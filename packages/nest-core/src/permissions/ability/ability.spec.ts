import { PermissionAbility } from './permission-ability';
import { permission, permissionMatches } from './permission.util';
import { RoleBasedAbilityFactory } from './role-based-ability.factory';

describe('permissionMatches', () => {
  it.each([
    ['articles:read', 'articles:read', true],
    ['articles:read', 'articles:update', false],
    ['articles:*', 'articles:update', true],
    ['*:read', 'comments:read', true],
    ['*', 'anything:at-all', true],
    ['articles', 'articles:read', false],
    ['blog.articles:*', 'blog.articles:read', true],
    ['articles:*', 'comments:read', false],
  ])('%s covers %s -> %s', (granted, required, expected) => {
    expect(permissionMatches(granted, required)).toBe(expected);
  });

  it('builds permission strings', () => {
    expect(permission('articles', 'read')).toBe('articles:read');
  });
});

describe('RoleBasedAbilityFactory', () => {
  const factory = new RoleBasedAbilityFactory({
    roles: { editor: ['articles:*'], viewer: ['*:read'] },
    superRoles: ['root'],
  });

  it('merges direct permissions with role permissions', () => {
    const ability = factory.createForPrincipal({ id: 'u', roles: ['viewer'], permissions: ['reports:export'] });
    expect(ability.can('read', 'articles')).toBe(true);
    expect(ability.can('export', 'reports')).toBe(true);
    expect(ability.can('delete', 'articles')).toBe(false);
    expect(ability.hasRole('viewer')).toBe(true);
    expect(ability.hasRole('editor')).toBe(false);
  });

  it('grants everything to super roles', () => {
    const ability = factory.createForPrincipal({ id: 'u', roles: ['root'] });
    expect(ability.can('drop', 'database')).toBe(true);
    expect(ability.hasRole('anything')).toBe(true);
  });

  it('ignores unknown roles and deduplicates grants', () => {
    const ability = factory.createForPrincipal({ id: 'u', roles: ['ghost', 'editor', 'editor'] });
    expect(ability.permissions).toEqual(['articles:*']);
    expect(new PermissionAbility([]).has('a:b')).toBe(false);
  });
});
