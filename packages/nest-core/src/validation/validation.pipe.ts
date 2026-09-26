import { ValidationPipe, type ValidationPipeOptions } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

import { type ValidationIssue, ValidationFailedError } from '../exceptions';

/** Flattens nested `class-validator` errors into `{ field: 'a.b.0.c', messages }` entries. */
export function flattenValidationErrors(errors: ValidationError[], parent = ''): ValidationIssue[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ field, messages: Object.values(error.constraints) }] : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

/**
 * Nest `ValidationPipe` with safe defaults: strips and rejects unknown properties, transforms payloads
 * into DTO instances, and reports errors as `ValidationFailedError` with per-field details.
 *
 * @example
 *   app.useGlobalPipes(createValidationPipe());
 */
export function createValidationPipe(options: ValidationPipeOptions = {}): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: false,
    exceptionFactory: (errors: ValidationError[]) => new ValidationFailedError(flattenValidationErrors(errors)),
    ...options,
  });
}
