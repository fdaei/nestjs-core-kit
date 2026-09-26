/** Role name → granted permissions (`resource:action`, wildcards allowed). */
export type RolePermissionMap = Readonly<Record<string, readonly string[]>>;

export interface PermissionsOptions {
  roles?: RolePermissionMap;
  /** Roles that bypass every role, permission and policy check. Default none. */
  superRoles?: readonly string[];
}

export type PermissionMode = 'all' | 'any';

export interface PermissionRequirement {
  permissions: readonly string[];
  mode: PermissionMode;
}
