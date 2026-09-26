import { type ArgumentsHost, Catch, type ExceptionFilter, Injectable, Logger, Optional } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { throwError } from 'rxjs';

import type { HttpRequestLike } from '../common';
import { ErrorResponseFormatter } from './error-response.formatter';
import type { ErrorBody } from './interfaces';

/**
 * Catches everything and renders the standard error format through the active HTTP adapter
 * (Express or Fastify). Unexpected errors are logged with their stack and hidden from clients.
 *
 * - `http`: writes the `ErrorResponse` body.
 * - `rpc`: re-emits the error body as an observable error for the transport to serialize.
 * - `graphql`/`ws`: returns the exception untouched so the transport's own formatting applies.
 */
@Catch()
@Injectable()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    @Optional() private readonly formatter: ErrorResponseFormatter = new ErrorResponseFormatter(),
  ) {}

  catch(exception: unknown, host: ArgumentsHost): unknown {
    const type = host.getType<'http' | 'rpc' | 'ws' | 'graphql'>();

    if (type === 'http') {
      const http = host.switchToHttp();
      const request = http.getRequest<HttpRequestLike>();
      const { status, body } = this.formatter.format(exception, request);
      this.log(exception, body.error);
      this.adapterHost.httpAdapter.reply(http.getResponse(), body, status);
      return undefined;
    }

    if (type === 'rpc') {
      const { body } = this.formatter.format(exception);
      this.log(exception, body.error);
      return throwError(() => body.error);
    }

    return exception;
  }

  private log(exception: unknown, error: ErrorBody): void {
    const summary = `${error.method ?? ''} ${error.path ?? ''} ${error.statusCode} ${error.code}`.trim();
    if (error.statusCode >= 500) {
      this.logger.error(
        `${summary}: ${exception instanceof Error ? exception.message : String(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.debug(`${summary}: ${error.message}`);
    }
  }
}
