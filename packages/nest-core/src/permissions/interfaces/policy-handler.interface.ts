import type { ExecutionContext, Type } from '@nestjs/common';

import type { Awaitable } from '../../common';
import type { AuthenticatedRequest, Principal } from '../../auth';
import type { Ability } from './ability.interface';

export interface PolicyContext<P extends Principal = Principal> {
  principal: P;
  ability: Ability;
  request: AuthenticatedRequest<P>;
  executionContext: ExecutionContext;
}

/** Injectable policy: resolved from the DI container, so it can use repositories/services. */
export interface IPolicyHandler<P extends Principal = Principal> {
  handle(context: PolicyContext<P>): Awaitable<boolean>;
}

export type PolicyHandlerCallback<P extends Principal = Principal> = (context: PolicyContext<P>) => Awaitable<boolean>;

/** A policy is an inline callback, a handler instance, or an injectable handler class. */
export type PolicyHandler<P extends Principal = Principal> =
  PolicyHandlerCallback<P> | IPolicyHandler<P> | Type<IPolicyHandler<P>>;
