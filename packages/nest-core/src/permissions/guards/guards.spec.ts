import { Injectable } from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import { httpContext } from '../../../test/helpers/context';
import type { Principal } from '../../auth';
import { ForbiddenError, UnauthenticatedError } from '../../exceptions';
import { RoleBasedAbilityFactory } from '../ability';
import { CheckPolicies, RequireAnyPermission, RequirePermissions, Roles } from '../decorators';
import type { IPolicyHandler, PolicyContext } from '../interfaces';
import { PermissionsGuard } from './permissions.guard';
import { PoliciesGuard } from './policies.guard';
import { RolesGuard } from './roles.guard';

@Injectable()
class OwnsResourcePolicy implements IPolicyHandler {
  handle({ principal, request }: PolicyContext): boolean {
    return request.params?.ownerId === principal.id;
  }
}

class Routes {
  open(): void {}
  @Roles('admin', 'editor') editorial(): void {}
  @RequirePermissions('articles:update', 'articles:publish') publish(): void {}
  @RequireAnyPermission('reports:read', 'reports:export') reports(): void {}
  @CheckPolicies(({ ability }) => ability.can('read', 'articles'), OwnsResourcePolicy) owned(): void {}
}

const factory = new RoleBasedAbilityFactory({ roles: { editor: ['articles:*'], analyst: ['reports:read'] } });
const reflector = new Reflector();

function ctx(handler: keyof Routes, user?: Principal, extra: Record<string, unknown> = {}) {
  return httpContext({ controller: Routes, handler: Routes.prototype[handler], request: { user, ...extra } });
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(reflector, factory);

  it('passes routes without @Roles()', async () => {
    await expect(guard.canActivate(ctx('open'))).resolves.toBe(true);
  });

  it('requires any of the listed roles', async () => {
    await expect(guard.canActivate(ctx('editorial', { id: 'u', roles: ['editor'] }))).resolves.toBe(true);
    await expect(guard.canActivate(ctx('editorial', { id: 'u', roles: ['viewer'] }))).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('requires authentication when roles are declared', async () => {
    await expect(guard.canActivate(ctx('editorial'))).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});

describe('PermissionsGuard', () => {
  const guard = new PermissionsGuard(reflector, factory);

  it('requires every permission of @RequirePermissions()', async () => {
    await expect(guard.canActivate(ctx('publish', { id: 'u', roles: ['editor'] }))).resolves.toBe(true);
    await expect(
      guard.canActivate(ctx('publish', { id: 'u', permissions: ['articles:update'] })),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_PERMISSIONS' });
  });

  it('requires one permission of @RequireAnyPermission()', async () => {
    await expect(guard.canActivate(ctx('reports', { id: 'u', roles: ['analyst'] }))).resolves.toBe(true);
    await expect(guard.canActivate(ctx('reports', { id: 'u', roles: ['editor'] }))).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('builds the ability once per request', async () => {
    const spy = jest.spyOn(factory, 'createForPrincipal');
    const context = ctx('publish', { id: 'u', roles: ['editor'] });
    await guard.canActivate(context);
    await new RolesGuard(reflector, factory).canActivate(context);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('PoliciesGuard', () => {
  let guard: PoliciesGuard;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ providers: [OwnsResourcePolicy] }).compile();
    guard = new PoliciesGuard(reflector, factory, module.get(ModuleRef));
  });

  it('runs callback and injectable policies', async () => {
    const editor = { id: 'u1', roles: ['editor'] };
    await expect(guard.canActivate(ctx('owned', editor, { params: { ownerId: 'u1' } }))).resolves.toBe(true);
    await expect(guard.canActivate(ctx('owned', editor, { params: { ownerId: 'u2' } }))).rejects.toMatchObject({
      code: 'POLICY_DENIED',
    });
  });

  it('denies when the inline policy fails', async () => {
    await expect(
      guard.canActivate(ctx('owned', { id: 'u1', roles: [] }, { params: { ownerId: 'u1' } })),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
