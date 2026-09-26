import type { Principal } from '../../auth';
import { AppendMetadata } from '../../common';
import { POLICIES_KEY } from '../constants';
import type { PolicyHandler } from '../interfaces';

/**
 * Runs fine-grained policies after role/permission checks; **all** must return `true`.
 * Handlers may be callbacks, instances, or injectable classes (resolved from the DI container).
 *
 * @example
 *   @CheckPolicies(({ ability }) => ability.can('read', 'reports'), IsOwnerPolicy)
 */
export const CheckPolicies = <P extends Principal = Principal>(
  ...handlers: PolicyHandler<P>[]
): ClassDecorator & MethodDecorator => AppendMetadata(POLICIES_KEY, handlers);
