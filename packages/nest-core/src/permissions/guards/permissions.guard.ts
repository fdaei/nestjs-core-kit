import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { ForbiddenError } from '../../exceptions';
import { resolveAbility } from '../ability/ability.resolver';
import { PERMISSIONS_KEY } from '../constants';
import { type Ability, AbilityFactory, type PermissionRequirement } from '../interfaces';

export function satisfies(ability: Ability, requirement: PermissionRequirement): boolean {
  const check = (permission: string) => ability.has(permission);
  return requirement.mode === 'all' ? requirement.permissions.every(check) : requirement.permissions.some(check);
}

/** Enforces `@RequirePermissions()` / `@RequireAnyPermission()`. Passes when the route declares none. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly abilityFactory: AbilityFactory,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirements = this.reflector.getAllAndMerge<PermissionRequirement[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requirements.length) return true;

    const { ability } = await resolveAbility(context, this.abilityFactory);
    if (!requirements.every((requirement) => satisfies(ability, requirement))) {
      throw new ForbiddenError('Insufficient permissions', { code: 'INSUFFICIENT_PERMISSIONS' });
    }
    return true;
  }
}
