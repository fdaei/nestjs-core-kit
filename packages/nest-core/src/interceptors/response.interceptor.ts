import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, type Observable } from 'rxjs';

import { getRequestId, type HttpRequestLike, type PaginationMeta } from '../common';
import { RAW_RESPONSE_KEY } from './constants';
import { isPaginated } from './paginated.util';

export interface ResponseEnvelope<T> {
  data: T;
  meta: ResponseMeta;
}

export interface ResponseMeta extends Partial<PaginationMeta> {
  requestId?: string;
  timestamp: string;
}

/**
 * Wraps successful HTTP responses as `{ data, meta }`. `Paginated<T>` results become
 * `{ data: items, meta: { page, limit, total, pages, ... } }`. Skips `@RawResponse()` routes,
 * `StreamableFile`/`Buffer` results and non-HTTP contexts.
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    if (this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [context.getHandler(), context.getClass()])) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<HttpRequestLike>();
    return next.handle().pipe(map((data: unknown) => this.wrap(data, request)));
  }

  wrap(data: unknown, request: HttpRequestLike): unknown {
    if (data instanceof StreamableFile || Buffer.isBuffer(data)) return data;

    const meta: ResponseMeta = { requestId: getRequestId(request), timestamp: new Date().toISOString() };
    if (isPaginated(data)) return { data: data.items, meta: { ...data.meta, ...meta } };
    return { data: data ?? null, meta } satisfies ResponseEnvelope<unknown>;
  }
}
