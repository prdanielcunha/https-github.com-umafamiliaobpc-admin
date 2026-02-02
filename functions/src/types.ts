
// Tipos espelhados do frontend para consistência

export interface OrgRole {
  id: string;
  label: string;
  category: 'board' | 'pastoral' | 'ministry' | 'admin' | 'member' | 'system_access';
  permissions?: string[];
}

export interface RoleAssignment {
  id: string;
  uid: string;
  roleId: string;
  status: 'active' | 'inactive';
}

export interface UserGlobalRoles {
  adminMaster?: boolean;
}

export interface GrantAccessRequest {
  targetUid: string;
  roleId: string;
  scope?: any;
}

export interface RevokeAccessRequest {
  targetUid: string;
  assignmentId: string;
}

export interface SetMasterRequest {
  targetUid: string;
  enabled: boolean;
}
