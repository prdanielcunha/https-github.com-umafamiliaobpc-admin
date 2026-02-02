
import { NextResponse } from "next/server";
import { verifyAuth, logAudit, calculateAndSyncClaims, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    const ownerEmail = process.env.OWNER_EMAIL;
    if (!ownerEmail) return errorResponse("Server misconfiguration: OWNER_EMAIL not set", 500);

    if (decodedToken.email !== ownerEmail) {
      return errorResponse("Access denied. You are not the system owner.", 403);
    }

    const db = adminDb();
    
    // Safety check: Is there already an admin master?
    // We only allow bootstrap if NO users have adminMaster: true in globalRoles
    // OR if the caller *is* the owner attempting recovery.
    // For this implementation, we simply allow the Owner to always restore their own access.
    
    // 1. Update DB
    await db.collection("users").doc(decodedToken.uid).set({
      email: decodedToken.email,
      globalRoles: { adminMaster: true }
    }, { merge: true });

    // 2. Sync Claims
    await calculateAndSyncClaims(decodedToken.uid);

    // 3. Audit
    await logAudit(
      decodedToken.uid, 
      decodedToken.email || "Owner", 
      "BOOTSTRAP_SYSTEM", 
      "System Owner initialized/restored Master Admin access."
    );

    return NextResponse.json({ success: true, message: "Bootstrap successful. Refresh your browser." });

  } catch (error: any) {
    return errorResponse(error.message, 500);
  }
}