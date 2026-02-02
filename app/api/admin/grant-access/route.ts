
import { NextResponse } from "next/server";
import { verifyAuth, assertAdminMaster, logAudit, calculateAndSyncClaims, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    const isMaster = await assertAdminMaster(decodedToken);
    if (!isMaster) return errorResponse("Forbidden: Requires Master Admin", 403);

    const { targetUid, roleId, scope } = await request.json();
    if (!targetUid || !roleId) return errorResponse("Missing targetUid or roleId");

    const db = adminDb();

    // 1. Create Assignment
    const assignRef = await db.collection("roleAssignments").add({
      uid: targetUid,
      roleId,
      scope: scope || {},
      status: "active",
      createdAt: new Date(),
      createdBy: decodedToken.uid
    });

    // 2. Sync Claims
    await calculateAndSyncClaims(targetUid);

    // 3. Audit
    await logAudit(
      decodedToken.uid,
      decodedToken.email || "Admin",
      "GRANT_ACCESS",
      `Granted system role ${roleId} to ${targetUid}`
    );

    return NextResponse.json({ success: true, assignmentId: assignRef.id });

  } catch (error: any) {
    return errorResponse(error.message, 500);
  }
}