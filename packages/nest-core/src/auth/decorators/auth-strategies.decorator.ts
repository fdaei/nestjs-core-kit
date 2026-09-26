import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';

import { AUTH_STRATEGY_NAMES_KEY } from '../constants';
import { AuthGuard } from '../guards/auth.guard';

/** Restricts a route/controller to the named strategies (default: every registered strategy). */
export const UseAuthStrategies = (...names: string[]): ClassDecorator & MethodDecorator =>
  SetMetadata(AUTH_STRATEGY_NAMES_KEY, names);

/**
 * Applies `AuthGuard` locally, for apps that do not register it globally.
 *
 * @example
 *   @Auth('jwt') @Get('me') me(@CurrentUser() user: Principal) {}
 */
export function Auth(...strategies: string[]): ClassDecorator & MethodDecorator {
  return strategies.length
    ? applyDecorators(UseAuthStrategies(...strategies), UseGuards(AuthGuard))
    : applyDecorators(UseGuards(AuthGuard));
}
