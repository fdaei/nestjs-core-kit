import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import { getRequest } from '../../common';
import type { AuthorizedRequest } from '../ability/ability.resolver';
import type { Ability } from '../interfaces';

export function currentAbilityFactory(_data: unknown, context: ExecutionContext): Ability {
  const { ability } = getRequest<AuthorizedRequest>(context);
  if (!ability) {
    throw new Error('@CurrentAbility() needs a route guarded by @Roles, @RequirePermissions or @CheckPolicies');
  }
  return ability;
}

/** Injects the request's `Ability`, e.g. to filter results by what the caller may see. */
export const CurrentAbility = createParamDecorator<undefined>(currentAbilityFactory);
