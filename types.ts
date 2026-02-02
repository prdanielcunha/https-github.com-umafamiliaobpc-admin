
export interface GlobalRoles {
  adminMaster?: boolean;
}

export interface UserClaims {
  adminMaster?: boolean;
  perms?: string[];
}

// 1. Perfil Único
export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  // Cache do primário para display rápido, mas a verdade está em unitMemberships
  primaryUnitId?: string; 
  globalRoles?: GlobalRoles;
  // Claims decodificados do token (Client-side use only)
  claims?: UserClaims;
  // Legacy / Migration fields
  appRoles?: Record<string, any>;
  appPermissions?: Record<string, any>;
}

// 2. Unidades
export interface Unit {
  id: string;
  name: string;
  city?: string;
  address?: string;
  isActive: boolean;
  createdAt?: any;
}

// 3. Ministérios
export interface Ministry {
  id: string;
  name: string;
  category?: string; // Ex: 'music', 'kids', 'general'
  isActive: boolean;
  // Se o ministério é local (ex: Louvor da Sede) ou Global (ex: Departamento Nacional)
  unitScope?: string | 'GLOBAL'; 
}

// 4. Membership Unidades (N:N)
export interface UnitMembership {
  id: string; // Composite: unitId_uid
  unitId: string;
  uid: string;
  isPrimary: boolean;
  since: any;
  status: 'active' | 'inactive';
}

// 5. Membership Ministérios (N:N)
export interface MinistryFunctions {
  musician?: boolean;
  vocalist?: boolean;
  soundTech?: boolean;
  instrumentalist?: boolean;
  leader?: boolean; // Generic leader flag for filtering
}

export interface MinistryMembership {
  id: string; // Composite: ministryId_uid
  ministryId: string;
  uid: string;
  since: any;
  status: 'active' | 'inactive';
  functions?: MinistryFunctions;
}

// 6. Catálogo de Cargos e Permissões
export type RoleCategory = 'board' | 'pastoral' | 'ministry' | 'admin' | 'member' | 'system_access';
export type ScopeType = 'global' | 'unit' | 'ministry';

export interface OrgRole {
  id: string;
  label: string; // Ex: "Tesoureiro", "Pastor Auxiliar", "Líder de Louvor"
  category: RoleCategory;
  scopeType: ScopeType;
  isActive: boolean;
  permissions?: string[]; // Lista de IDs de permissão
}

// Definição das Permissões do Sistema
export const SYSTEM_PERMISSIONS = [
  { id: 'view_dashboard', label: 'Visualizar Dashboard' },
  { id: 'manage_users', label: 'Gerenciar Usuários (CRUD)' },
  { id: 'manage_structure', label: 'Gerenciar Estrutura (Unidades/Ministérios)' },
  { id: 'manage_roles', label: 'Gerenciar Cargos & Atribuições' },
  { id: 'manage_finance', label: 'Acesso Financeiro' },
  { id: 'audit_logs', label: 'Visualizar Logs de Auditoria' },
  { id: 'view_reports', label: 'Visualizar Relatórios' },
  { id: 'memberships_manage', label: 'Gerenciar Vínculos (Membros)' }
];

// 7. Atribuições de Cargos
export interface RoleAssignment {
  id: string;
  uid: string;
  roleId: string;
  scope: {
    unitId?: string;
    ministryId?: string;
  };
  startAt: any;
  endAt?: any;
  status: 'active' | 'inactive';
  createdAt: any;
  createdBy: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  details: string;
  timestamp: any;
}

export type AppId = 'calendar' | 'worship' | 'kids' | 'finance';
export const APP_IDS: AppId[] = ['calendar', 'worship', 'kids', 'finance'];