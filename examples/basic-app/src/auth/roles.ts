import type { RolePermissionMap } from '@my-org/nest-core';

/** Role → permission grants for the default `RoleBasedAbilityFactory`. `admin` is a super role. */
export const ROLES: RolePermissionMap = {
  viewer: ['articles:read'],
  author: ['articles:read', 'articles:create', 'articles:update'],
  editor: ['articles:*'],
};
