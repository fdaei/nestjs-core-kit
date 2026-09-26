import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  Logger,
  type LogLevel,
  type NestInterceptor,
  Optional,
} from '@nestjs/common';
import { type Observable, tap } from 'rxjs';

import type { AuthenticatedRequest } from '../auth';
import { getRequestId } from '../common';
import { LOGGING_OPTIONS } from './constants';

export interface LoggingOptions {
  /** Level for successful requests. Default `log`. */
  level?: Extract<LogLevel, 'log' | 'debug' | 'verbose'>;
  /** Path prefixes never logged (e.g. health probes). Default `['/health']`. */
  ignorePaths?: readonly string[];
}

interface ResponseLike {
  statusCode?: number;
}

/**
 * Logs one line per HTTP request: method, path, status, duration, request id and principal id.
 * Headers and bodies are deliberately not logged (tokens, PII).
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');
  private readonly level: NonNullable<LoggingOptions['level']>;
  private readonly ignorePaths: readonly string[];

  constructor(@Optional() @Inject(LOGGING_OPTIONS) options: LoggingOptions = {}) {
    this.level = options.level ?? 'log';
    this.ignorePaths = options.ignorePaths ?? ['/health'];
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const path = request.originalUrl ?? request.url ?? '';
    if (this.ignorePaths.some((prefix) => path.startsWith(prefix))) return next.handle();

    const startedAt = performance.now();
    const describe = (status: number | undefined) => {
      const duration = (performance.now() - startedAt).toFixed(1);
      const who = request.user ? ` user=${request.user.id}` : '';
      return `${request.method} ${path} ${status ?? '-'} ${duration}ms rid=${getRequestId(request) ?? '-'}${who}`;
    };

    return next.handle().pipe(
      tap({
        next: () => this.logger[this.level](describe(http.getResponse<ResponseLike>().statusCode)),
        error: (error: unknown) => {
          const status = error instanceof HttpException ? error.getStatus() : 500;
          if (status >= 500) this.logger.error(describe(status));
          else this.logger.warn(describe(status));
        },
      }),
    );
  }
}
