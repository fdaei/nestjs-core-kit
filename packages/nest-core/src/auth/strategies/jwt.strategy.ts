import { type Algorithm, type JwtPayload, TokenExpiredError, verify } from 'jsonwebtoken';

import { UnauthenticatedError } from '../../exceptions';
import type { Principal } from '../interfaces';
import { BearerTokenStrategy } from './bearer-token.strategy';

export interface JwtStrategyOptions<P extends Principal = Principal> {
  /** Strategy name used by `@UseAuthStrategies()`. Default `jwt`. */
  name?: string;
  /** Shared secret (HMAC) or PEM public key (RSA/ECDSA/EdDSA). */
  secretOrPublicKey: string | Buffer;
  /**
   * Accepted algorithms. Always pinned, to prevent algorithm-confusion attacks.
   * Default `['HS256']`.
   */
  algorithms?: Algorithm[];
  issuer?: string | string[];
  audience?: string | string[];
  /** Seconds of clock skew tolerated for `exp`/`nbf`. Default `0`. */
  clockTolerance?: number;
  /** Maps the verified payload to a principal. Default: `sub` → id, `roles`, `permissions` (or space-separated `scope`). */
  toPrincipal?: (payload: JwtPayload) => P;
}

/**
 * Verifies `Authorization: Bearer <jwt>` locally with `jsonwebtoken`.
 *
 * Register an instance directly, or subclass it as an `@Injectable()` to read the key from config:
 *
 * @example
 *   @Injectable()
 *   export class AppJwtStrategy extends JwtStrategy {
 *     constructor(config: AppConfig) { super({ secretOrPublicKey: config.JWT_SECRET, issuer: 'my-app' }); }
 *   }
 */
export class JwtStrategy<P extends Principal = Principal> extends BearerTokenStrategy<P> {
  readonly name: string;

  constructor(private readonly options: JwtStrategyOptions<P>) {
    super();
    this.name = options.name ?? 'jwt';
  }

  protected validate(token: string): P {
    let payload: JwtPayload;
    try {
      const decoded = verify(token, this.options.secretOrPublicKey, {
        algorithms: this.options.algorithms ?? ['HS256'],
        issuer: this.options.issuer as string | [string, ...string[]] | undefined,
        audience: this.options.audience as string | [string, ...string[]] | undefined,
        clockTolerance: this.options.clockTolerance,
        complete: false,
      });
      if (typeof decoded === 'string') throw new Error('JWT payload must be an object');
      payload = decoded;
    } catch (error: unknown) {
      if (error instanceof TokenExpiredError) {
        throw new UnauthenticatedError('Token has expired', { code: 'TOKEN_EXPIRED', cause: error });
      }
      throw new UnauthenticatedError('Invalid token', { code: 'INVALID_TOKEN', cause: error });
    }

    const principal = (this.options.toPrincipal ?? defaultToPrincipal)(payload) as P;
    if (!principal?.id) throw new UnauthenticatedError('Token has no subject', { code: 'INVALID_TOKEN' });
    return principal;
  }
}

function defaultToPrincipal(payload: JwtPayload): Principal {
  const scope = typeof payload['scope'] === 'string' ? payload['scope'].split(' ').filter(Boolean) : undefined;
  return {
    id: payload.sub ?? '',
    roles: stringArray(payload['roles']),
    permissions: stringArray(payload['permissions']) ?? scope,
    claims: payload,
  };
}

function stringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : undefined;
}
