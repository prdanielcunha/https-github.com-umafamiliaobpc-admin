
import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "../../../lib/firebase-admin";

export async function verifyAuth(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await adminAuth().verifyIdToken(token);
    return decodedToken;
  } catch (error) {
    console.error("Token verification failed", error);
    return null;
  }
}

export async function assertAdminMaster(decodedToken: any) {
  // 1. Check Claims (Fastest)
  if (decodedToken.adminMaster === true) return true;

  // 2. Database Fallback
  const db = adminDb();
  const userDoc = await db.collection("users").doc(decodedToken.uid).get();
  const userData = userDoc.data();
  
  if (userData?.globalRoles?.adminMaster === true) return true;

  return false;
}

export async function logAudit(actorUid: string, actorName: string, action: string, details: string) {
  const db = adminDb();
  try {
    await db.collection("auditLogs").add({
      actorUid,
      actorName: actorName || "System",
      action,
      details,
      timestamp: new Date(), // Firestore Admin uses native Date or FieldValue
    });
  } catch (e) {
    console.error("Audit log failed", e);
  }
}

export async function calculateAndSyncClaims(uid: string) {
  const db = adminDb();
  const auth = adminAuth();

  try {
    // 1. Fetch User Global Data
    const userDoc = await db.collection('users').doc(uid).get();
    const userData = userDoc.data();
    const isMaster = userData?.globalRoles?.adminMaster === true;

    // 2. Fetch Active Assignments
    const assignmentsSnap = await db.collection('roleAssignments')
      .where('uid', '==', uid)
      .where('status', '==', 'active')
      .get();

    // 3. Map Permissions
    const permissionsSet = new Set<string>();
    
    if (!assignmentsSnap.empty) {
      // Optimized: Fetch all roles once (assuming < 100 roles total in system)
      const rolesSnap = await db.collection('orgRoles').get();
      const allRoles = rolesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      assignmentsSnap.docs.forEach(assignDoc => {
        const assign = assignDoc.data();
        const roleDef = allRoles.find((r: any) => r.id === assign.roleId);
        
        if (roleDef && Array.isArray(roleDef.permissions)) {
          roleDef.permissions.forEach((p: string) => permissionsSet.add(p));
        }
      });
    }

    const finalClaims = {
      adminMaster: isMaster,
      perms: Array.from(permissionsSet)
    };

    await auth.setCustomUserClaims(uid, finalClaims);
    return finalClaims;

  } catch (e) {
    console.error(`Claims sync failed for ${uid}`, e);
    throw new Error("Claims sync failed");
  }
}

export function errorResponse(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status });
}
