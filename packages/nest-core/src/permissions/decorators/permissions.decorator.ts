import { AppendMetadata } from '../../common';
import { permission } from '../ability/permission.util';
import { PERMISSIONS_KEY } from '../constants';
import type { PermissionRequirement } from '../interfaces';

/**
 * Requires **all** of the given `resource:action` permissions.
 * Stacked decorators (class + method) must all pass.
 *
 * @example
 *   @RequirePermissions('articles:update', 'articles:publish')
 */
export const RequirePermissions = (...permissions: string[]): ClassDecorator & MethodDecorator =>
  AppendMetadata<PermissionRequirement>(PERMISSIONS_KEY, { permissions, mode: 'all' });

/** Requires **at least one** of the given permissions. */
export const RequireAnyPermission = (...permissions: string[]): ClassDecorator & MethodDecorator =>
  AppendMetadata<PermissionRequirement>(PERMISSIONS_KEY, { permissions, mode: 'any' });

/**
 * Creates a type-safe permission decorator for one resource. Misspelled actions fail to compile.
 *
 * @example
 *   export const ArticlePermission = createPermissionDecorator('articles', ['read', 'create', 'publish']);
 *
 *   @ArticlePermission('publish')
 *   publish() {}
 */
export function createPermissionDecorator<const A extends string>(resource: string, _actions?: readonly A[]) {
  return (...actions: [A, ...A[]]): ClassDecorator & MethodDecorator =>
    RequirePermissions(...actions.map((action) => permission(resource, action)));
}
