import type { ExecutionContext } from '@nestjs/common';

import type { HttpRequestLike } from '../types';

/**
 * Returns the request object for HTTP, GraphQL and RPC contexts without depending on
 * `@nestjs/graphql` or `@nestjs/microservices`.
 *
 * - `http`: the platform request (Express/Fastify).
 * - `graphql`: `context.req`, i.e. the 3rd resolver argument's `req` (standard Apollo/Mercurius setup).
 * - `rpc`: the message payload, so guards can read/attach data on it as they do for HTTP.
 */
export function getRequest<T extends object = HttpRequestLike>(context: ExecutionContext): T {
  const type = context.getType<'http' | 'rpc' | 'ws' | 'graphql'>();

  switch (type) {
    case 'http':
      return context.switchToHttp().getRequest<T>();
    case 'graphql': {
      const gqlContext = context.getArgByIndex<{ req?: T } | undefined>(2);
      if (!gqlContext?.req) throw new Error('GraphQL context has no `req`; set `context: ({ req }) => ({ req })`');
      return gqlContext.req;
    }
    case 'rpc':
      return context.switchToRpc().getData<T>();
    case 'ws':
      return context.switchToWs().getClient<T>();
    default:
      throw new Error(`Unsupported execution context type: ${String(type)}`);
  }
}

/** Returns a single header value (first one when repeated), matched case-insensitively. */
export function getHeader(request: { headers?: Record<string, unknown> }, name: string): string | undefined {
  const headers = request.headers;
  if (!headers) return undefined;

  const value = headers[name.toLowerCase()] ?? headers[name];
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}
