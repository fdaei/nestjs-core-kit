import type { ExecutionContext } from '@nestjs/common';

import type { Awaitable, HttpRequestLike } from '../../common';
import type { Principal } from './principal.interface';

/**
 * Pluggable authentication mechanism used by `AuthGuard`.
 *
 * Contract:
 * - return a `Principal` when the request carries valid credentials for this strategy;
 * - return `null`/`undefined` when the request carries **no** credentials this strategy understands,
 *   so the guard tries the next strategy;
 * - throw (typically `UnauthenticatedError`) when credentials are present but invalid, which stops the chain.
 */
export interface AuthStrategy<P extends Principal = Principal> {
  /** Unique name, referenced by `@UseAuthStrategies()`. */
  readonly name: string;
  authenticate(request: HttpRequestLike, context: ExecutionContext): Awaitable<P | null | undefined>;
}
