import type { Ability } from '../interfaces';
import { permission, permissionMatches } from './permission.util';

/** `Ability` over a flat set of permission strings and roles. */
export class PermissionAbility implements Ability {
  readonly roles: readonly string[];
  readonly permissions: readonly string[];

  constructor(
    permissions: Iterable<string>,
    roles: Iterable<string> = [],
    private readonly superuser = false,
  ) {
    this.permissions = Object.freeze([...new Set(permissions)]);
    this.roles = Object.freeze([...new Set(roles)]);
  }

  can(action: string, resource: string): boolean {
    return this.has(permission(resource, action));
  }

  has(required: string): boolean {
    return this.superuser || this.permissions.some((granted) => permissionMatches(granted, required));
  }

  hasRole(role: string): boolean {
    return this.superuser || this.roles.includes(role);
  }
}
