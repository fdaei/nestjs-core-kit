import type { Type } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { getMetadataStorage, validateSync, type ValidationError } from 'class-validator';

export interface ConfigIssue {
  property: string;
  constraints: string[];
}

/** Raised at startup when configuration does not match its schema; lists every problem at once. */
export class ConfigValidationError extends Error {
  override readonly name = 'ConfigValidationError';

  constructor(
    readonly schema: string,
    readonly issues: ConfigIssue[],
  ) {
    super(
      `Invalid configuration for ${schema}:\n` +
        issues.map((issue) => `  - ${issue.property}: ${issue.constraints.join('; ')}`).join('\n'),
    );
  }
}

/**
 * Converts raw values (usually `process.env`) into a validated, frozen instance of `schema`.
 *
 * - String values are implicitly converted to each property's declared type (`number`, `string`, ...);
 *   use `@EnvBoolean()` / `@EnvList()` for booleans and lists.
 * - Property initializers act as defaults.
 * - Only properties declared on the schema (with a validator or an initializer) are kept, so unrelated
 *   variables such as `PATH` never end up on the config object.
 */
export function validateConfig<T extends object>(schema: Type<T>, raw: Record<string, unknown>): Readonly<T> {
  const declared = declaredProperties(schema);
  const input = Object.fromEntries(Object.entries(raw).filter(([key]) => declared.has(key)));

  const instance = plainToInstance(schema, input, { enableImplicitConversion: true, exposeDefaultValues: true });
  const errors = validateSync(instance, { skipMissingProperties: false });
  if (errors.length) throw new ConfigValidationError(schema.name, flatten(errors));

  return Object.freeze(instance);
}

function declaredProperties(schema: Type<object>): Set<string> {
  const validated = getMetadataStorage()
    .getTargetValidationMetadatas(schema, '', true, false)
    .map((metadata) => metadata.propertyName);
  return new Set([...validated, ...Object.keys(new schema())]);
}

function flatten(errors: ValidationError[], parent = ''): ConfigIssue[] {
  return errors.flatMap((error) => {
    const property = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ property, constraints: Object.values(error.constraints) }] : [];
    return [...own, ...flatten(error.children ?? [], property)];
  });
}
