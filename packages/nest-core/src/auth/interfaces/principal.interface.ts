import type { HttpRequestLike } from '../../common';

/**
 * The authenticated caller (user, service account, API client). Strategies map their credential
 * (JWT payload, API key record, session) onto this shape; extend it for app-specific claims.
 */
export interface Principal {
  /** Stable subject identifier. */
  id: string;
  roles?: readonly string[];
  /** Directly granted permissions, in `resource:action` form. */
  permissions?: readonly string[];
  /** Raw claims from the credential, for app-specific checks. */
  claims?: Readonly<Record<string, unknown>>;
}

export interface AuthenticatedRequest<P extends Principal = Principal> extends HttpRequestLike {
  user?: P;
  /** Name of the strategy that authenticated `user`. */
  authStrategy?: string;
}
