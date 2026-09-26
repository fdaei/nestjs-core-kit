import type { ExecutionContext } from '@nestjs/common';

import type { AuthenticatedRequest, Principal } from '../../auth';
import { getRequest } from '../../common';
import { UnauthenticatedError } from '../../exceptions';
import type { Ability, AbilityFactory } from '../interfaces';

export interface AuthorizedRequest<P extends Principal = Principal> extends AuthenticatedRequest<P> {
  ability?: Ability;
}

/**
 * Returns the principal and its ability for this request, building the ability at most once
 * per request (cached on `request.ability`) however many guards ask for it.
 */
export async function resolveAbility(
  context: ExecutionContext,
  factory: AbilityFactory,
): Promise<{ request: AuthorizedRequest; principal: Principal; ability: Ability }> {
  const request = getRequest<AuthorizedRequest>(context);
  const principal = request.user;
  // Authorization metadata on a route implies authentication; a missing user means AuthGuard did not run
  // (or the route is @Public()).
  if (!principal) throw new UnauthenticatedError();

  request.ability ??= await factory.createForPrincipal(principal);
  return { request, principal, ability: request.ability };
}
