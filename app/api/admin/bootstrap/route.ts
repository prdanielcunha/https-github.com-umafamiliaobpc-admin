
import { NextResponse } from "next/server";
import { verifyAuth, logAudit, calculateAndSyncClaims, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    // Permitir via variável de ambiente OU hardcoded para o e-mail do dono específico
    const ownerEmail = process.env.OWNER_EMAIL;
    const hardcodedOwner = "pastordanielpcunha@gmail.com";

    const requestEmail = decodedToken.email;

    // Verificação de segurança: Só permite se o e-mail do token for o do dono
    const isOwner = requestEmail === ownerEmail || requestEmail === hardcodedOwner;

    if (!isOwner) {
      return errorResponse(`Access denied. You (${requestEmail}) are not the system owner.`, 403);
    }

    const db = adminDb();
    
    // 1. Update DB (Fonte da verdade visual)
    await db.collection("users").doc(decodedToken.uid).set({
      email: requestEmail,
      displayName: decodedToken.name || "Master Admin",
      photoURL: decodedToken.picture || null,
      globalRoles: { adminMaster: true }
    }, { merge: true });

    // 2. Sync Claims (Fonte da verdade segurança - Token)
    await calculateAndSyncClaims(decodedToken.uid);

    // 3. Audit
    await logAudit(
      decodedToken.uid, 
      requestEmail || "Owner", 
      "BOOTSTRAP_SYSTEM", 
      "System Owner initialized/restored Master Admin access manually."
    );

    return NextResponse.json({ success: true, message: "Acesso Master restaurado com sucesso. A página será recarregada." });

  } catch (error: any) {
    console.error("Bootstrap error:", error);
    return errorResponse(error.message, 500);
  }
}
