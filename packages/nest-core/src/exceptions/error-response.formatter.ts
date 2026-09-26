import { HttpException, HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';

import { getRequestId, type HttpRequestLike, isPlainObject } from '../common';
import { ApplicationException } from './application.exception';
import { EXCEPTIONS_OPTIONS } from './constants';
import type { ErrorResponse, ExceptionsOptions, ResolvedError } from './interfaces';

const INTERNAL_ERROR: ResolvedError = {
  status: HttpStatus.INTERNAL_SERVER_ERROR,
  code: 'INTERNAL_ERROR',
  message: 'Internal server error',
};

/** `404` → `NOT_FOUND`, `422` → `UNPROCESSABLE_ENTITY`, unknown → `HTTP_<status>`. */
export function codeForStatus(status: number): string {
  const name = (HttpStatus as unknown as Record<number, string | undefined>)[status];
  return name ?? `HTTP_${status}`;
}

/**
 * Turns any thrown value into the standard `ErrorResponse`. Override it (provide a subclass for
 * `ErrorResponseFormatter`) to change the wire format without touching the filter.
 */
@Injectable()
export class ErrorResponseFormatter {
  constructor(@Optional() @Inject(EXCEPTIONS_OPTIONS) protected readonly options: ExceptionsOptions = {}) {}

  resolve(exception: unknown): ResolvedError {
    if (exception instanceof ApplicationException) {
      return {
        status: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    for (const mapper of this.options.mappers ?? []) {
      const mapped = mapper(exception);
      if (mapped) return mapped;
    }

    if (exception instanceof HttpException) return this.fromHttpException(exception);

    if (this.options.exposeInternalErrors && exception instanceof Error) {
      return { ...INTERNAL_ERROR, message: exception.message || INTERNAL_ERROR.message };
    }
    return INTERNAL_ERROR;
  }

  format(exception: unknown, request?: HttpRequestLike): { status: number; body: ErrorResponse } {
    const { status, code, message, details } = this.resolve(exception);

    const body: ErrorResponse = {
      error: {
        statusCode: status,
        code,
        message,
        ...(details === undefined ? {} : { details }),
        path: request?.originalUrl ?? request?.url,
        method: request?.method,
        requestId: request ? getRequestId(request, this.options.requestIdHeader) : undefined,
        timestamp: new Date().toISOString(),
      },
    };

    if (this.options.exposeInternalErrors && status >= 500 && exception instanceof Error) {
      body.error.stack = exception.stack;
    }
    return { status, body };
  }

  /** Handles Nest's built-in exceptions, including `ValidationPipe`'s `{ message: string[] }` shape. */
  protected fromHttpException(exception: HttpException): ResolvedError {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const code = codeForStatus(status);

    if (isPlainObject(response)) {
      const { message } = response;
      if (Array.isArray(message)) return { status, code, message: 'Validation failed', details: message };
      if (typeof message === 'string') return { status, code, message };
    }
    return { status, code, message: typeof response === 'string' ? response : exception.message };
  }
}
