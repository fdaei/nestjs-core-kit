import { HttpException, HttpStatus } from '@nestjs/common';

export interface ApplicationExceptionOptions {
  /** Human-readable message, safe to show to clients. */
  message: string;
  /** Stable, machine-readable error code (e.g. `ARTICLE_NOT_FOUND`). Clients switch on this, not on messages. */
  code: string;
  status?: HttpStatus;
  /** Structured, client-safe extra data (field errors, limits, ids). */
  details?: unknown;
  /** Underlying error; logged, never serialized to clients. */
  cause?: unknown;
}

/**
 * Base class for errors raised intentionally by application code. Extends `HttpException`, so it
 * also works with Nest's built-in filter, but carries a stable `code` and optional `details` that
 * `GlobalExceptionFilter` renders in the standard error format.
 */
export class ApplicationException extends HttpException {
  readonly code: string;
  readonly details?: unknown;

  constructor({ message, code, status = HttpStatus.BAD_REQUEST, details, cause }: ApplicationExceptionOptions) {
    super({ message, code, details }, status, { cause });
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}
