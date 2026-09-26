import type { Awaitable } from '../../common';
import type { Principal } from '../../auth';

/** What the current principal may do. Built once per request by an `AbilityFactory`. */
export interface Ability {
  readonly roles: readonly string[];
  /** Effective permissions (direct grants plus those inherited from roles). */
  readonly permissions: readonly string[];
  /** `can('update', 'articles')` checks the `articles:update` permission, honoring wildcards. */
  can(action: string, resource: string): boolean;
  /** Checks a full `resource:action` permission string. */
  has(permission: string): boolean;
  hasRole(role: string): boolean;
}

/**
 * Builds the `Ability` for a principal. The default `RoleBasedAbilityFactory` resolves roles through a
 * static map; provide your own (via `NestCoreModule` `permissions.abilityFactory`) to load grants from a
 * database, a remote policy service, or a library such as CASL.
 */
export abstract class AbilityFactory<P extends Principal = Principal> {
  abstract createForPrincipal(principal: P): Awaitable<Ability>;
}
