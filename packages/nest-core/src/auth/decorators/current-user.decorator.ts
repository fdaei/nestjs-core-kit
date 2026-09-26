import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import { getRequest } from '../../common';
import type { AuthenticatedRequest, Principal } from '../interfaces';

export function currentUserFactory(key: keyof Principal | undefined, context: ExecutionContext): unknown {
  const user = getRequest<AuthenticatedRequest>(context).user;
  return key ? user?.[key] : user;
}

/**
 * Injects the authenticated principal, or one of its fields.
 *
 * @example
 *   get(@CurrentUser() user: Principal, @CurrentUser('id') userId: string) {}
 */
export const CurrentUser = createParamDecorator<keyof Principal | undefined>(currentUserFactory);
