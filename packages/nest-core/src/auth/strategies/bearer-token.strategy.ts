import type { ExecutionContext } from '@nestjs/common';

import { type Awaitable, getHeader, type HttpRequestLike } from '../../common';
import type { AuthStrategy, Principal } from '../interfaces';

/** Extracts the token from `Authorization: Bearer <token>`; `undefined` when absent or another scheme. */
export function extractBearerToken(request: HttpRequestLike): string | undefined {
  const header = getHeader(request, 'authorization');
  if (!header) return undefined;

  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (rest.length || !token || scheme.toLowerCase() !== 'bearer') return undefined;
  return token;
}

/**
 * Base for strategies that authenticate an opaque or self-contained bearer token.
 * Subclasses implement `validate()`; requests without a bearer token fall through to the next strategy.
 *
 * @example
 *   @Injectable()
 *   export class SessionTokenStrategy extends BearerTokenStrategy {
 *     readonly name = 'session';
 *     constructor(private readonly sessions: SessionService) { super(); }
 *     validate(token: string) { return this.sessions.findPrincipal(token); }
 *   }
 */
export abstract class BearerTokenStrategy<P extends Principal = Principal> implements AuthStrategy<P> {
  abstract readonly name: string;

  authenticate(request: HttpRequestLike, context: ExecutionContext): Awaitable<P | null | undefined> {
    const token = extractBearerToken(request);
    return token ? this.validate(token, request, context) : null;
  }

  /** Resolve the principal for `token`; throw `UnauthenticatedError` if it is invalid. */
  protected abstract validate(token: string, request: HttpRequestLike, context: ExecutionContext): Awaitable<P>;
}
