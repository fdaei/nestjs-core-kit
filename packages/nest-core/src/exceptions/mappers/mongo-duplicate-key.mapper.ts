import { HttpStatus } from '@nestjs/common';

import type { ExceptionMapper } from '../interfaces';

interface MongoLikeError {
  code?: unknown;
  message?: unknown;
  keyValue?: Record<string, unknown>;
  keyPattern?: Record<string, unknown>;
}

/**
 * Maps MongoDB duplicate-key errors (E11000, from the driver or Mongoose) to `409 CONFLICT`.
 * Prefers structured fields (`code`, `keyValue`) over parsing the message, which is not a stable contract.
 */
export const mongoDuplicateKeyMapper: ExceptionMapper = (exception) => {
  if (exception === null || typeof exception !== 'object') return undefined;

  const error = exception as MongoLikeError;
  const message = typeof error.message === 'string' ? error.message : '';
  if (error.code !== 11000 && !/E11000 duplicate key error/i.test(message)) return undefined;

  const field =
    Object.keys(error.keyValue ?? error.keyPattern ?? {})[0] ??
    /dup key:\s*\{\s*([^:\s]+)\s*:/.exec(message)?.[1] ??
    /index:\s*(\S+?)(?:_-?\d+)?\s/.exec(message)?.[1];

  return {
    status: HttpStatus.CONFLICT,
    code: 'DUPLICATE_KEY',
    message: field ? `The ${field} is already in use.` : 'The value is already in use.',
    details: field ? { field } : undefined,
  };
};
