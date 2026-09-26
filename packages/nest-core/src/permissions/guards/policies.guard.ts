import { type CanActivate, type ExecutionContext, Injectable, type Type } from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';

import { ForbiddenError } from '../../exceptions';
import { resolveAbility } from '../ability/ability.resolver';
import { POLICIES_KEY } from '../constants';
import { AbilityFactory, type IPolicyHandler, type PolicyContext, type PolicyHandler } from '../interfaces';

/** Enforces `@CheckPolicies()`. Handlers run sequentially and stop at the first denial. */
@Injectable()
export class PoliciesGuard implements CanActivate {
  private readonly created = new Map<Type<IPolicyHandler>, Promise<IPolicyHandler>>();

  constructor(
    private readonly reflector: Reflector,
    private readonly abilityFactory: AbilityFactory,
    private readonly moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handlers = this.reflector
      .getAllAndMerge<PolicyHandler[][]>(POLICIES_KEY, [context.getHandler(), context.getClass()])
      .flat();
    if (!handlers.length) return true;

    const { request, principal, ability } = await resolveAbility(context, this.abilityFactory);
    const policyContext: PolicyContext = { principal, ability, request, executionContext: context };

    for (const handler of handlers) {
      if (!(await this.run(handler, policyContext))) {
        throw new ForbiddenError('Access denied by policy', { code: 'POLICY_DENIED' });
      }
    }
    return true;
  }

  private async run(handler: PolicyHandler, context: PolicyContext): Promise<boolean> {
    if (isHandlerClass(handler)) return (await this.instantiate(handler)).handle(context);
    if (typeof handler === 'function') return handler(context);
    return handler.handle(context);
  }

  /** Prefer a provider registered in the app; otherwise construct it once with DI and reuse it. */
  private instantiate(type: Type<IPolicyHandler>): Promise<IPolicyHandler> {
    try {
      return Promise.resolve(this.moduleRef.get(type, { strict: false }));
    } catch {
      let instance = this.created.get(type);
      if (!instance) {
        instance = this.moduleRef.create(type);
        this.created.set(type, instance);
      }
      return instance;
    }
  }
}

function isHandlerClass(handler: PolicyHandler): handler is Type<IPolicyHandler> {
  return (
    typeof handler === 'function' &&
    typeof (handler.prototype as Partial<IPolicyHandler> | undefined)?.handle === 'function'
  );
}
