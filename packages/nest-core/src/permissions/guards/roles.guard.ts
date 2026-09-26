import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { ForbiddenError } from '../../exceptions';
import { resolveAbility } from '../ability/ability.resolver';
import { ROLES_KEY } from '../constants';
import { AbilityFactory } from '../interfaces';

/** Enforces `@Roles()`. Passes when the route declares no roles. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly abilityFactory: AbilityFactory,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirements = this.reflector.getAllAndMerge<string[][]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requirements.length) return true;

    const { ability } = await resolveAbility(context, this.abilityFactory);
    const granted = requirements.every((anyOf) => anyOf.some((role) => ability.hasRole(role)));
    if (!granted) throw new ForbiddenError('Insufficient role', { code: 'INSUFFICIENT_ROLE' });
    return true;
  }
}
