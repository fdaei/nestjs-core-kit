/** DI token for `PermissionsOptions`. */
export const PERMISSIONS_OPTIONS = Symbol('PERMISSIONS_OPTIONS');

export const ROLES_KEY = 'nest-core:permissions:roles';
export const PERMISSIONS_KEY = 'nest-core:permissions:permissions';
export const POLICIES_KEY = 'nest-core:permissions:policies';

/** Matches every resource or action in a permission string. */
export const WILDCARD = '*';
export const PERMISSION_SEPARATOR = ':';
