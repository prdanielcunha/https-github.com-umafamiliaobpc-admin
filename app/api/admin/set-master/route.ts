
import { NextResponse } from "next/server";
import { verifyAuth, assertAdminMaster, logAudit, calculateAndSyncClaims, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    const isMaster = await assertAdminMaster(decodedToken);
    if (!isMaster) return errorResponse("Forbidden: Requires Master Admin", 403);

    const { targetUid, enabled } = await request.json();
    if (!targetUid) return errorResponse("Missing targetUid");

    const db = adminDb();

    // 1. Update DB
    await db.collection("users").doc(targetUid).set({
      globalRoles: { adminMaster: enabled }
    }, { merge: true });

    // 2. Sync Claims
    await calculateAndSyncClaims(targetUid);

    // 3. Audit
    await logAudit(
      decodedToken.uid,
      decodedToken.email || "Admin",
      enabled ? "PROMOTE_MASTER" : "DEMOTE_MASTER",
      `${enabled ? 'Promoted' : 'Demoted'} user ${targetUid} regarding Master Admin privileges.`
    );

    return NextResponse.json({ success: true });

  } catch (error: any) {
    return errorResponse(error.message, 500);
  }
}