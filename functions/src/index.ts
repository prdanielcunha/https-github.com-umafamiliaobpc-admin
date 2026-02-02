
/**
 * Import function triggers from v2
 */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import { GrantAccessRequest, RevokeAccessRequest, SetMasterRequest, OrgRole, RoleAssignment } from "./types";

admin.initializeApp();
const db = admin.firestore();
const auth = admin.auth();

// --- HELPERS ---

/**
 * Verifica se o chamador é Admin Master.
 * Verifica Claims do Token (Rápido) OU checa email de Owner hardcoded para Bootstrap.
 */
async function assertAdminMaster(request: any) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Requer autenticação.');
  }

  // 1. Checa Claim (Padrão)
  if (request.auth.token.adminMaster === true) {
    return;
  }

  // 2. Backdoor Seguro para Bootstrap (Use variável de ambiente em produção)
  // Defina "OWNER_EMAIL" no .env ou via firebase functions:config:set
  const ownerEmail = process.env.OWNER_EMAIL || "pastordanielpcunha@gmail.com";
  if (request.auth.token.email === ownerEmail) {
    logger.info(`Bootstrap Access granted for owner: ${ownerEmail}`);
    return;
  }

  throw new HttpsError('permission-denied', 'Apenas Admin Master pode realizar esta operação.');
}

/**
 * Log de Auditoria Centralizado (Server-Side)
 */
async function logAudit(actorUid: string, actorName: string, action: string, details: string) {
  try {
    await db.collection('auditLogs').add({
      actorUid,
      actorName, // Pode vir do token
      action,
      details,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (e) {
    logger.error("Failed to write audit log", e);
  }
}

/**
 * CORE: Recalcula Claims do usuário baseando-se no Banco de Dados
 * 1. Lê flag adminMaster do /users/{uid}
 * 2. Lê roleAssignments ativos
 * 3. Cruza com orgRoles para obter permissões
 * 4. Seta Custom Claims
 */
async function calculateAndSyncClaims(uid: string) {
  try {
    // 1. Dados Globais do Usuário
    const userDoc = await db.collection('users').doc(uid).get();
    const userData = userDoc.data();
    const isMaster = userData?.globalRoles?.adminMaster === true;

    // 2. Buscar Assignments Ativos
    const assignmentsSnap = await db.collection('roleAssignments')
      .where('uid', '==', uid)
      .where('status', '==', 'active')
      .get();

    // 3. Buscar Definições de Roles para mapear permissões
    // Otimização: Em produção, poderia ter cache, mas Firestore é rápido o suficiente para admin actions
    const permissionsSet = new Set<string>();
    
    // Processar em paralelo
    const roleIds = assignmentsSnap.docs.map(d => d.data().roleId);
    
    if (roleIds.length > 0) {
      // O Firestore 'in' suporta até 10 itens (30 se usar spread com cuidado). 
      // Se tiver muitos roles, buscar tudo de orgRoles e filtrar em memória é mais seguro.
      const rolesSnap = await db.collection('orgRoles').get(); // Busca catálogo inteiro (pequeno)
      const allRoles = rolesSnap.docs.map(d => ({ id: d.id, ...d.data() } as OrgRole));

      // Cruzar dados
      assignmentsSnap.docs.forEach(assignDoc => {
        const assign = assignDoc.data();
        const roleDef = allRoles.find(r => r.id === assign.roleId);
        
        // Apenas roles de 'system_access' ou 'admin' conferem permissões técnicas no token
        // Roles eclesiásticos (pastor) são puramente informativos no DB, a menos que tenham permissions explícitas
        if (roleDef && roleDef.permissions && Array.isArray(roleDef.permissions)) {
          roleDef.permissions.forEach(p => permissionsSet.add(p));
        }
      });
    }

    const finalClaims = {
      adminMaster: isMaster,
      perms: Array.from(permissionsSet)
    };

    // 4. Setar Claims no Auth
    await auth.setCustomUserClaims(uid, finalClaims);
    
    logger.info(`Claims synced for ${uid}`, finalClaims);
    return finalClaims;

  } catch (e) {
    logger.error(`Error syncing claims for ${uid}`, e);
    throw new HttpsError('internal', 'Erro ao sincronizar permissões.');
  }
}

// --- FUNCTIONS ---

/**
 * 1. grantAccess
 * Atribui um cargo de sistema e atualiza claims.
 */
export const grantAccess = onCall(async (request) => {
  await assertAdminMaster(request);

  const { targetUid, roleId, scope } = request.data as GrantAccessRequest;
  
  if (!targetUid || !roleId) {
    throw new HttpsError('invalid-argument', 'Missing targetUid or roleId');
  }

  // Validar se o Role existe e é de sistema (opcional, mas bom pra segurança)
  const roleDoc = await db.collection('orgRoles').doc(roleId).get();
  if (!roleDoc.exists) {
    throw new HttpsError('not-found', 'Cargo não encontrado.');
  }
  const roleData = roleDoc.data() as OrgRole;
  // if (roleData.category !== 'system_access' && roleData.category !== 'admin') {
  //   throw new HttpsError('failed-precondition', 'Apenas cargos de sistema podem ser atribuídos via grantAccess.');
  // }

  // Criar Atribuição
  const assignRef = await db.collection('roleAssignments').add({
    uid: targetUid,
    roleId,
    scope: scope || {},
    status: 'active',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: request.auth?.uid
  });

  // Recalcular Claims
  await calculateAndSyncClaims(targetUid);

  // Audit
  await logAudit(
    request.auth!.uid, 
    request.auth!.token.email || 'Admin', 
    'GRANT_ACCESS', 
    `Atribuiu ${roleData.label} para ${targetUid}`
  );

  return { success: true, assignmentId: assignRef.id };
});

/**
 * 2. revokeAccess
 * Remove atribuição e atualiza claims.
 */
export const revokeAccess = onCall(async (request) => {
  await assertAdminMaster(request);

  const { targetUid, assignmentId } = request.data as RevokeAccessRequest;

  if (!assignmentId || !targetUid) {
    throw new HttpsError('invalid-argument', 'Missing assignmentId or targetUid');
  }

  // Marcar como inativo
  await db.collection('roleAssignments').doc(assignmentId).update({
    status: 'inactive',
    endAt: admin.firestore.FieldValue.serverTimestamp(),
    endedBy: request.auth?.uid
  });

  // Recalcular Claims
  await calculateAndSyncClaims(targetUid);

  await logAudit(
    request.auth!.uid,
    request.auth!.token.email || 'Admin',
    'REVOKE_ACCESS',
    `Revogou acesso ID ${assignmentId} de ${targetUid}`
  );

  return { success: true };
});

/**
 * 3. setAdminMaster
 * O "God Mode" toggle.
 */
export const setAdminMaster = onCall(async (request) => {
  await assertAdminMaster(request); // Apenas um master pode criar outro master

  const { targetUid, enabled } = request.data as SetMasterRequest;

  // Atualizar DB (Fonte da verdade visual)
  await db.collection('users').doc(targetUid).set({
    globalRoles: { adminMaster: enabled }
  }, { merge: true });

  // Sincronizar Claims (Fonte da verdade segurança)
  await calculateAndSyncClaims(targetUid);

  await logAudit(
    request.auth!.uid,
    request.auth!.token.email || 'Admin',
    enabled ? 'PROMOTE_MASTER' : 'DEMOTE_MASTER',
    `${enabled ? 'Promoveu' : 'Removeu'} Master Admin para ${targetUid}`
  );

  return { success: true };
});

/**
 * 4. syncClaimsForUser
 * Utilitário para forçar resync se o banco estiver desatualizado do token.
 */
export const syncClaimsForUser = onCall(async (request) => {
  await assertAdminMaster(request);
  const { targetUid } = request.data;
  const claims = await calculateAndSyncClaims(targetUid);
  return { success: true, claims };
});
