import { Transform } from 'class-transformer';

import { parseBoolean } from './env.util';

/**
 * Parses `true/false/1/0/yes/no/on/off` into a boolean. Needed because implicit conversion
 * turns any non-empty string, including `"false"`, into `true`. Pair with `@IsBoolean()`.
 */
export const EnvBoolean = (): PropertyDecorator =>
  Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const value = obj[key];
    return typeof value === 'string' ? (parseBoolean(value) ?? value) : value;
  });

/** Splits a delimited string into a trimmed string array. Pair with `@IsString({ each: true })`. */
export const EnvList = (separator = ','): PropertyDecorator =>
  Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const value = obj[key];
    return typeof value === 'string'
      ? value
          .split(separator)
          .map((item) => item.trim())
          .filter(Boolean)
      : value;
  });
