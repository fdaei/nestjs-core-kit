import { HttpStatus } from '@nestjs/common';

import { ApplicationException } from './application.exception';

interface ErrorInit {
  code?: string;
  details?: unknown;
  cause?: unknown;
}

/** 400: the request is malformed. */
export class BadRequestError extends ApplicationException {
  constructor(message = 'Bad request', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.BAD_REQUEST, ...init, code: init.code ?? 'BAD_REQUEST' });
  }
}

/** 400: input failed validation. `details` lists the offending fields. */
export class ValidationFailedError extends ApplicationException {
  constructor(details: ValidationIssue[], message = 'Validation failed', init: Omit<ErrorInit, 'details'> = {}) {
    super({
      message,
      status: HttpStatus.BAD_REQUEST,
      code: init.code ?? 'VALIDATION_FAILED',
      details,
      cause: init.cause,
    });
  }
}

export interface ValidationIssue {
  /** Dot path of the offending property, e.g. `address.city` or `items.0.qty`. */
  field: string;
  messages: string[];
}

/** 401: no or invalid credentials. */
export class UnauthenticatedError extends ApplicationException {
  constructor(message = 'Authentication required', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.UNAUTHORIZED, ...init, code: init.code ?? 'UNAUTHENTICATED' });
  }
}

/** 403: authenticated but not allowed. */
export class ForbiddenError extends ApplicationException {
  constructor(message = 'Access denied', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.FORBIDDEN, ...init, code: init.code ?? 'FORBIDDEN' });
  }
}

/** 404: the resource does not exist (or must not be revealed). */
export class NotFoundError extends ApplicationException {
  constructor(message = 'Resource not found', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.NOT_FOUND, ...init, code: init.code ?? 'NOT_FOUND' });
  }
}

/** 409: the request conflicts with current state (duplicates, version mismatch). */
export class ConflictError extends ApplicationException {
  constructor(message = 'Resource conflict', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.CONFLICT, ...init, code: init.code ?? 'CONFLICT' });
  }
}

/** 422: well-formed input that breaks a business rule. */
export class BusinessRuleError extends ApplicationException {
  constructor(message: string, init: ErrorInit = {}) {
    super({ message, status: HttpStatus.UNPROCESSABLE_ENTITY, ...init, code: init.code ?? 'BUSINESS_RULE_VIOLATION' });
  }
}

/** 429: rate or quota exceeded. */
export class TooManyRequestsError extends ApplicationException {
  constructor(message = 'Too many requests', init: ErrorInit = {}) {
    super({ message, status: HttpStatus.TOO_MANY_REQUESTS, ...init, code: init.code ?? 'TOO_MANY_REQUESTS' });
  }
}
