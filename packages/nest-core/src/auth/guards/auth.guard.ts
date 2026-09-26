import { type CanActivate, type ExecutionContext, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { getRequest } from '../../common';
import { UnauthenticatedError } from '../../exceptions';
import { AUTH_STRATEGIES, AUTH_STRATEGY_NAMES_KEY, IS_PUBLIC_KEY, OPTIONAL_AUTH_KEY } from '../constants';
import type { AuthenticatedRequest, AuthStrategy } from '../interfaces';

/**
 * Authenticates the request with the registered `AuthStrategy` chain and stores the principal on
 * `request.user`. Strategies run in registration order; the first one returning a principal wins.
 *
 * Honors `@Public()`, `@OptionalAuth()` and `@UseAuthStrategies()`.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional() @Inject(AUTH_STRATEGIES) private readonly strategies: AuthStrategy[] = [],
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = getRequest<AuthenticatedRequest>(context);
    if (request.user) return true; // already authenticated (e.g. by an upstream guard or gateway)

    const optional = this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH_KEY, targets) ?? false;
    const names = this.reflector.getAllAndOverride<string[] | undefined>(AUTH_STRATEGY_NAMES_KEY, targets);

    for (const strategy of this.select(names)) {
      const principal = await strategy.authenticate(request, context);
      if (principal) {
        request.user = principal;
        request.authStrategy = strategy.name;
        return true;
      }
    }

    if (optional) return true;
    throw new UnauthenticatedError();
  }

  private select(names: string[] | undefined): AuthStrategy[] {
    if (this.strategies.length === 0) {
      throw new Error('AuthGuard has no strategies; register them via NestCoreModule `auth.strategies`');
    }
    if (!names?.length) return this.strategies;

    const selected = this.strategies.filter((strategy) => names.includes(strategy.name));
    if (selected.length !== names.length) {
      const known = this.strategies.map((strategy) => strategy.name);
      this.logger.warn(`Unknown auth strategy in [${names.join(', ')}]; registered: [${known.join(', ')}]`);
    }
    return selected;
  }
}
