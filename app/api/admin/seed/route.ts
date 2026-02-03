import { NextResponse } from "next/server";
import { verifyAuth, assertAdminMaster, logAudit, errorResponse } from "../utils";
import { adminDb } from "../../../../lib/firebase-admin";

export async function POST(request: Request) {
  try {
    const decodedToken = await verifyAuth(request);
    if (!decodedToken) return errorResponse("Unauthorized", 401);

    const isMaster = await assertAdminMaster(decodedToken);
    if (!isMaster) return errorResponse("Forbidden: Requires Master Admin", 403);

    const db = adminDb();
    const batch = db.batch();

    // --- DATA DEFINITIONS ---

    const UNITS = [
      { id: "monte_castelo", name: "Monte Castelo", city: "Cambé" },
      { id: "industrial", name: "Industrial", city: "Londrina" }
    ];

    const MINISTRIES = [
      { id: "mc_louvor", name: "Ministério de Louvor", unit: "monte_castelo", cat: "music" },
      { id: "mc_kids", name: "OBPC Kids", unit: "monte_castelo", cat: "kids" },
      { id: "mc_onfire", name: "Jovens OnFire", unit: "monte_castelo", cat: "youth" },
      { id: "mc_mulheres", name: "Rede de Mulheres", unit: "monte_castelo", cat: "women" },
      { id: "mc_homens", name: "Rede de Homens", unit: "monte_castelo", cat: "men" },
      { id: "mc_midia_tech", name: "Mídia & Tech", unit: "monte_castelo", cat: "media" },
      { id: "mc_diaconia_recepcao", name: "Diaconia & Recepção", unit: "monte_castelo", cat: "service" },
      { id: "mc_teatro_danca", name: "Teatro & Dança", unit: "monte_castelo", cat: "arts" },
      { id: "ind_louvor", name: "Ministério de Louvor", unit: "industrial", cat: "music" },
      { id: "ind_kids", name: "OBPC Kids", unit: "industrial", cat: "kids" },
      { id: "ind_start", name: "Jovens Start", unit: "industrial", cat: "youth" },
      { id: "ind_mulheres", name: "Rede de Mulheres", unit: "industrial", cat: "women" },
      { id: "ind_homens", name: "Rede de Homens", unit: "industrial", cat: "men" },
      { id: "ind_midia_tech", name: "Mídia & Tech", unit: "industrial", cat: "media" },
      { id: "ind_diaconia_recepcao", name: "Diaconia & Recepção", unit: "industrial", cat: "service" },
      { id: "ind_teatro_danca", name: "Teatro & Dança", unit: "industrial", cat: "arts" },
    ];

    const ROLES = [
      { id: "pastor_presidente", label: "Pastor Presidente", category: "pastoral", scopeType: "unit" },
      { id: "pastor_vice", label: "Pastor Vice-Presidente", category: "pastoral", scopeType: "unit" },
      { id: "tesoureiro", label: "Tesoureiro(a)", category: "board", scopeType: "unit" },
      { id: "secretaria", label: "Secretária(o) Eclesiástica", category: "board", scopeType: "unit" },
      { id: "lider_ministerio", label: "Líder de Ministério", category: "ministry", scopeType: "ministry" },
      { id: "membro_ativo", label: "Membro Ativo", category: "member", scopeType: "unit" },
      { id: "frequentador", label: "Frequentador", category: "member", scopeType: "unit" },
      { id: "visitante", label: "Visitante", category: "member", scopeType: "unit" },
      { 
        id: "access_master_admin", 
        label: "Master Admin", 
        category: "system_access", 
        scopeType: "global", 
        permissions: ['view_dashboard', 'manage_users', 'manage_structure', 'manage_roles', 'manage_finance', 'audit_logs', 'view_reports', 'memberships_manage'] 
      },
      { 
        id: "access_editor", 
        label: "Editor", 
        category: "system_access", 
        scopeType: "global", 
        permissions: ['view_dashboard', 'manage_users', 'view_reports'] 
      },
      { 
        id: "access_user", 
        label: "User", 
        category: "system_access", 
        scopeType: "global", 
        permissions: [] 
      }
    ];

    // --- BATCH OPERATIONS ---

    UNITS.forEach(u => {
      const ref = db.collection("units").doc(u.id);
      batch.set(ref, { name: u.name, city: u.city, isActive: true }, { merge: true });
    });

    MINISTRIES.forEach(m => {
      const ref = db.collection("ministries").doc(m.id);
      batch.set(ref, { 
        name: m.name, 
        unitScope: m.unit, 
        category: m.cat,
        isActive: true 
      }, { merge: true });
    });

    ROLES.forEach(r => {
      const ref = db.collection("orgRoles").doc(r.id);
      batch.set(ref, { 
        label: r.label, 
        category: r.category, 
        scopeType: r.scopeType,
        permissions: r.permissions || [],
        isActive: true 
      }, { merge: true });
    });

    await batch.commit();

    // Audit
    await logAudit(
      decodedToken.uid,
      decodedToken.email || "Admin",
      "SEED_DATABASE_SAFE",
      "Executed secure server-side database seeding."
    );

    return NextResponse.json({
      success: true,
      data: {
        units: UNITS.length,
        ministries: MINISTRIES.length,
        roles: ROLES.length
      }
    });

  } catch (error: any) {
    console.error("Seed error:", error);
    return errorResponse(error.message, 500);
  }
}