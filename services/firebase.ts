import * as firebaseApp from "firebase/app";
import { 
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut as firebaseSignOut, onAuthStateChanged, IdTokenResult
} from "firebase/auth";
import { 
  getFirestore, doc, getDoc, setDoc, updateDoc, collection, query, 
  getDocs, where, addDoc, serverTimestamp, orderBy, deleteDoc, writeBatch
} from "firebase/firestore";
// Removed firebase-functions imports as we now use Vercel API Routes
import { 
  UserProfile, AuditLog, Unit, Ministry, OrgRole, RoleAssignment, 
  UnitMembership, MinistryMembership, GlobalRoles, MinistryFunctions
} from "../types";

const firebaseConfig = {
  apiKey: "AIzaSyCQyzV8Zx8kUf-fI-kIjcQ-SJNSCL36WfI",
  authDomain: "afamiliaobpc.firebaseapp.com",
  projectId: "afamiliaobpc",
  storageBucket: "afamiliaobpc.firebasestorage.app",
  messagingSenderId: "547294496485",
  appId: "1:547294496485:web:6aeafcb92fffdb7b1f360c",
  measurementId: "G-T5BZCR3ZBN"
};

export const isFirebaseConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY_HERE" && firebaseConfig.apiKey !== "";

let app;
let auth: any = null;
let db: any = null;

if (isFirebaseConfigured) {
  try {
    app = firebaseApp.getApps().length === 0 ? firebaseApp.initializeApp(firebaseConfig) : firebaseApp.getApp();
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (e) { console.error("Firebase init failed", e); }
}

// --- HELPER: API CALLER ROBUSTO ---
const callApi = async (endpoint: string, body: any) => {
  if (!auth?.currentUser) throw new Error("Usuário não autenticado");
  
  const token = await auth.currentUser.getIdToken();
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 segundos max

  try {
    const res = await fetch(`/api/admin/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errorMessage = `Erro ${res.status}: ${res.statusText}`;
      try {
        const text = await res.text();
        try {
          const json = JSON.parse(text);
          if (json.error) errorMessage = json.error;
          else if (json.message) errorMessage = json.message;
        } catch {
          if (text.length < 200) errorMessage += ` - ${text}`;
          else errorMessage += " (Resposta inválida do servidor)";
        }
      } catch (e) {}
      throw new Error(errorMessage);
    }

    // Force token refresh if needed in some cases, but usually optional here
    // await auth.currentUser.getIdToken(true); 
    return res.json();
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error("O servidor demorou muito para responder (Timeout). Verifique as variáveis de ambiente na Vercel.");
    }
    throw error;
  }
};

// --- AUTH ---
export const signInWithGoogle = async () => {
  if (!auth) throw new Error("Auth indisponível");
  return signInWithPopup(auth, new GoogleAuthProvider());
};
export const signInEmail = (e: string, p: string) => signInWithEmailAndPassword(auth, e, p);
export const resetPassword = (e: string) => sendPasswordResetEmail(auth, e);
export const logout = () => auth ? firebaseSignOut(auth) : window.location.reload();

export const getUserProfile = async (uid: string) => {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { uid, ...snap.data() } as UserProfile : null;
  } catch (e) {
    console.error("getUserProfile failed", e);
    return null;
  }
};

// --- SERVERLESS API CALLS (SECURE OPS) ---

export const callSystemBootstrap = async () => {
  return callApi('bootstrap', {});
};

export const callSetAdminMaster = async (targetUid: string, enabled: boolean) => {
  return callApi('set-master', { targetUid, enabled });
};

export const callGrantAccess = async (targetUid: string, roleId: string, scope?: any) => {
  return callApi('grant-access', { targetUid, roleId, scope });
};

export const callRevokeAccess = async (targetUid: string, assignmentId: string) => {
  return callApi('revoke-access', { targetUid, assignmentId });
};

// --- LOGGING ---
export const logAction = async (actor: UserProfile, action: string, details: string) => {
  if (!db) return;
  try {
    await addDoc(collection(db, "auditLogs"), {
      actorUid: actor.uid,
      actorName: actor.displayName || actor.email,
      action,
      details,
      timestamp: serverTimestamp()
    });
  } catch (e) { console.error(e); }
};

export const fetchAuditLogs = async (): Promise<AuditLog[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "auditLogs"), orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog));
  } catch (e) {
    console.warn("fetchAuditLogs error", e);
    return [];
  }
};

// --- 1. USERS ---
export const fetchUsers = async (): Promise<UserProfile[]> => {
  if (!db) return [];
  try {
    const snapshot = await getDocs(collection(db, "users"));
    return snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile));
  } catch (e) {
    console.warn("fetchUsers error", e);
    return [];
  }
};

export const updateUserProfile = async (actor: UserProfile, target: UserProfile, updates: Partial<UserProfile>) => {
  if (!db) return;
  await updateDoc(doc(db, "users", target.uid), updates);
  await logAction(actor, "UPDATE_USER", `Editou perfil de ${target.displayName}`);
};

export const syncMasterUser = async (user: UserProfile) => {
  if (!db) return;
  const userRef = doc(db, "users", user.uid);
  await setDoc(userRef, { 
    uid: user.uid, 
    email: user.email, 
    displayName: user.displayName,
    globalRoles: { ...user.globalRoles, adminMaster: true }
  }, { merge: true });
};

// --- 2. UNITS ---
export const fetchUnits = async (): Promise<Unit[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "units"), orderBy("name"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Unit));
  } catch (e) { return []; }
};

export const createUnit = async (actor: UserProfile, data: Partial<Unit>) => {
  if (!db) return;
  const ref = await addDoc(collection(db, "units"), { ...data, isActive: true, createdAt: serverTimestamp() });
  await logAction(actor, "CREATE_UNIT", `Criou unidade: ${data.name}`);
  return ref.id;
};

export const updateUnit = async (actor: UserProfile, id: string, data: Partial<Unit>) => {
  if (!db) return;
  await updateDoc(doc(db, "units", id), data);
  await logAction(actor, "UPDATE_UNIT", `Atualizou unidade: ${id}`);
};

// --- 3. MINISTRIES ---
export const fetchMinistries = async (): Promise<Ministry[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "ministries"), orderBy("name"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Ministry));
  } catch (e) { return []; }
};

export const createMinistry = async (actor: UserProfile, data: Partial<Ministry>) => {
  if (!db) return;
  await addDoc(collection(db, "ministries"), { ...data, isActive: true });
  await logAction(actor, "CREATE_MINISTRY", `Criou ministério: ${data.name}`);
};

export const deleteMinistry = async (actor: UserProfile, id: string) => {
  if (!db) return;
  await deleteDoc(doc(db, "ministries", id));
  await logAction(actor, "DELETE_MINISTRY", `Removeu ministério: ${id}`);
};

// --- 4 & 5. MEMBERSHIPS (N:N) ---
export const fetchUserUnitMemberships = async (uid: string): Promise<UnitMembership[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "unitMemberships"), where("uid", "==", uid));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as UnitMembership));
  } catch (e) { return []; }
};

export const addUserToUnit = async (actor: UserProfile, uid: string, unitId: string, isPrimary: boolean) => {
  if (!db) return;
  const batch = writeBatch(db);

  if (isPrimary) {
    const existing = await fetchUserUnitMemberships(uid);
    existing.forEach(m => {
      if (m.isPrimary) batch.update(doc(db, "unitMemberships", m.id), { isPrimary: false });
    });
    batch.update(doc(db, "users", uid), { primaryUnitId: unitId });
  }

  const membershipRef = doc(db, "unitMemberships", `${unitId}_${uid}`);
  batch.set(membershipRef, {
    uid, unitId, isPrimary, status: 'active', since: serverTimestamp()
  });

  await batch.commit();
  await logAction(actor, "ADD_UNIT_MEMBER", `Adicionou user ${uid} à unidade ${unitId}`);
};

export const removeUserFromUnit = async (actor: UserProfile, membershipId: string) => {
  if (!db) return;
  await deleteDoc(doc(db, "unitMemberships", membershipId));
  await logAction(actor, "REMOVE_UNIT_MEMBER", `Removeu vínculo ${membershipId}`);
};

export const fetchUserMinistryMemberships = async (uid: string): Promise<MinistryMembership[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "ministryMemberships"), where("uid", "==", uid));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as MinistryMembership));
  } catch (e) { return []; }
};

export const addUserToMinistry = async (actor: UserProfile, uid: string, ministryId: string, functions: MinistryFunctions = {}) => {
  if (!db) return;
  await setDoc(doc(db, "ministryMemberships", `${ministryId}_${uid}`), {
    uid, ministryId, status: 'active', since: serverTimestamp(), functions
  });
  await logAction(actor, "ADD_MINISTRY_MEMBER", `Adicionou user ${uid} ao ministério ${ministryId}`);
};

export const updateMinistryMembership = async (actor: UserProfile, membershipId: string, functions: MinistryFunctions) => {
  if (!db) return;
  await updateDoc(doc(db, "ministryMemberships", membershipId), {
    functions
  });
  await logAction(actor, "UPDATE_MINISTRY_MEMBER", `Atualizou funções do membro ${membershipId}`);
};

export const removeUserFromMinistry = async (actor: UserProfile, membershipId: string) => {
  if (!db) return;
  await deleteDoc(doc(db, "ministryMemberships", membershipId));
  await logAction(actor, "REMOVE_MINISTRY_MEMBER", `Removeu vínculo ${membershipId}`);
};

// --- 6. ORG ROLES (CATALOG) ---
export const fetchOrgRoles = async (): Promise<OrgRole[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "orgRoles"), orderBy("label"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as OrgRole));
  } catch (e) { return []; }
};

export const createOrgRole = async (actor: UserProfile, data: Partial<OrgRole>) => {
  if (!db) return;
  await addDoc(collection(db, "orgRoles"), { ...data, isActive: true });
  await logAction(actor, "CREATE_ROLE", `Criou cargo: ${data.label}`);
};

export const deleteOrgRole = async (actor: UserProfile, id: string) => {
  if (!db) return;
  await deleteDoc(doc(db, "orgRoles", id));
  await logAction(actor, "DELETE_ROLE", `Removeu cargo: ${id}`);
};

// --- 7. ROLE ASSIGNMENTS ---
export const fetchAssignments = async (): Promise<RoleAssignment[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "roleAssignments"), where("status", "==", "active"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as RoleAssignment));
  } catch (e) { return []; }
};

export const createAssignment = async (actor: UserProfile, data: Partial<RoleAssignment>) => {
  if (!db) return;
  await addDoc(collection(db, "roleAssignments"), {
    ...data,
    status: 'active',
    createdAt: serverTimestamp(),
    createdBy: actor.uid
  });
  await logAction(actor, "ASSIGN_ROLE", `Atribuiu cargo ${data.roleId} a ${data.uid}`);
};

export const endAssignment = async (actor: UserProfile, id: string) => {
  if (!db) return;
  await updateDoc(doc(db, "roleAssignments", id), {
    status: 'inactive',
    endAt: serverTimestamp()
  });
  await logAction(actor, "END_ASSIGNMENT", `Encerrou atribuição ${id}`);
};

// --- GLOBAL & APP ROLES (PERMISSION SYSTEM) ---
export const updateUserGlobalRoles = async (actor: UserProfile, target: UserProfile, roles: GlobalRoles) => {
  if (!db) return;
  await updateDoc(doc(db, "users", target.uid), { globalRoles: roles });
  await logAction(actor, "UPDATE_GLOBAL_ROLES", `Atualizou roles globais de ${target.displayName || target.email}`);
};

export const updateUserAppRoles = async (actor: UserProfile, target: UserProfile, appId: string, roles: any) => {
  if (!db) return;
  await updateDoc(doc(db, "users", target.uid), { [`appPermissions.${appId}`]: roles });
  await logAction(actor, "UPDATE_APP_ROLES", `Atualizou permissões do app ${appId} para ${target.displayName || target.email}`);
};

export const getAppRolesForUser = async (appId: string, uid: string) => {
  if (!db) return {};
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
      const data = snap.data();
      return data.appPermissions?.[appId] || {};
    }
    return {};
  } catch (e) { return {}; }
};

// --- SEED DATABASE ---
export const seedDatabase = async (actor: UserProfile) => {
  // Chamada via API (Server-side) para contornar regras do Firestore que bloqueiam escrita direta nessas coleções
  try {
    const response = await callApi('seed', {});
    return response.data;
  } catch (error) {
    console.error("Seed falhou:", error);
    throw error;
  }
};

export { auth, db };