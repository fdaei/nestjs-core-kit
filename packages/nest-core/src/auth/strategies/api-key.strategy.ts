import { createHash, timingSafeEqual } from 'node:crypto';

import type { ExecutionContext } from '@nestjs/common';

import { type Awaitable, getHeader, type HttpRequestLike } from '../../common';
import { UnauthenticatedError } from '../../exceptions';
import type { AuthStrategy, Principal } from '../interfaces';

/** Constant-time string comparison (hashes first so lengths never leak). */
export function safeCompare(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * Authenticates service-to-service calls with a static key header (default `x-api-key`).
 * Subclass and implement `validateKey()` to look keys up (database, vault, config).
 *
 * @example
 *   @Injectable()
 *   export class PartnerKeyStrategy extends ApiKeyStrategy {
 *     readonly name = 'api-key';
 *     constructor(private readonly config: AppConfig) { super(); }
 *     validateKey(key: string) {
 *       return safeCompare(key, this.config.PARTNER_API_KEY) ? { id: 'partner', roles: ['service'] } : null;
 *     }
 *   }
 */
export abstract class ApiKeyStrategy<P extends Principal = Principal> implements AuthStrategy<P> {
  abstract readonly name: string;

  constructor(protected readonly header: string = 'x-api-key') {}

  async authenticate(request: HttpRequestLike, context: ExecutionContext): Promise<P | null> {
    const key = getHeader(request, this.header);
    if (!key) return null; // no key: let the next strategy try

    const principal = await this.validateKey(key, request, context);
    // A key was presented but is unknown: reject rather than fall through to anonymous access.
    if (!principal) throw new UnauthenticatedError('Invalid API key', { code: 'INVALID_API_KEY' });
    return principal;
  }

  /** Return the principal for `key`, or `null` when the key is unknown/revoked. */
  protected abstract validateKey(key: string, request: HttpRequestLike, context: ExecutionContext): Awaitable<P | null>;
}
