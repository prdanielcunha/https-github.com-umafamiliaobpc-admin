
import { NextResponse } from "next/server";
import { verifyAuth, assertAdminMaster, logAudit, calculateAndSyncClaims, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    const isMaster = await assertAdminMaster(decodedToken);
    if (!isMaster) return errorResponse("Forbidden: Requires Master Admin", 403);

    const { targetUid, assignmentId } = await request.json();
    if (!targetUid || !assignmentId) return errorResponse("Missing targetUid or assignmentId");

    const db = adminDb();

    // 1. Update Assignment
    await db.collection("roleAssignments").doc(assignmentId).update({
      status: "inactive",
      endAt: new Date(),
      endedBy: decodedToken.uid
    });

    // 2. Sync Claims
    await calculateAndSyncClaims(targetUid);

    // 3. Audit
    await logAudit(
      decodedToken.uid,
      decodedToken.email || "Admin",
      "REVOKE_ACCESS",
      `Revoked access ID ${assignmentId} from ${targetUid}`
    );

    return NextResponse.json({ success: true });

  } catch (error: any) {
    return errorResponse(error.message, 500);
  }
}