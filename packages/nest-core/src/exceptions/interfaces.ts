import type { HttpStatus } from '@nestjs/common';

/** Body of every error response produced by `GlobalExceptionFilter`. */
export interface ErrorResponse {
  error: ErrorBody;
}

export interface ErrorBody {
  statusCode: number;
  /** Stable machine-readable code, e.g. `NOT_FOUND`, `VALIDATION_FAILED`, `ARTICLE_LOCKED`. */
  code: string;
  message: string;
  details?: unknown;
  path?: string;
  method?: string;
  requestId?: string;
  timestamp: string;
  /** Only present when `exposeInternalErrors` is enabled (never in production). */
  stack?: string;
}

/** An exception reduced to what clients may see. */
export interface ResolvedError {
  status: HttpStatus | number;
  code: string;
  message: string;
  details?: unknown;
}

/**
 * Translates a third-party error (ORM, driver, SDK) into a client-facing error.
 * Return `undefined` when the exception is not one this mapper handles.
 */
export type ExceptionMapper = (exception: unknown) => ResolvedError | undefined;

export interface ExceptionsOptions {
  /** Include real messages and stacks of unexpected (5xx) errors in responses. Default `false`. */
  exposeInternalErrors?: boolean;
  /** Tried in order for exceptions that are not `ApplicationException`s. */
  mappers?: readonly ExceptionMapper[];
  /** Header carrying the correlation id. Default `x-request-id`. */
  requestIdHeader?: string;
}
