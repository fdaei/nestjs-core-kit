import { type DynamicModule, Module, type Type } from '@nestjs/common';

import { validateConfig } from './validate-config';

export interface TypedConfigModuleOptions<T extends object> {
  /** Class describing the configuration with `class-validator` decorators. Also the injection token. */
  schema: Type<T>;
  /**
   * Raw values. Default `process.env`. Load `.env` files beforehand, e.g. `node --env-file=.env`,
   * or return merged sources here.
   */
  load?: () => Record<string, unknown>;
  /** Register globally so any module can inject the schema. Default `true`. */
  isGlobal?: boolean;
}

/**
 * Validates configuration once at startup and provides it as an injectable, typed, frozen object.
 * Invalid configuration fails the bootstrap with a `ConfigValidationError` listing every problem.
 *
 * @example
 *   TypedConfigModule.forRoot({ schema: AppConfig })
 *   // ...
 *   constructor(private readonly config: AppConfig) {}
 */
@Module({})
export class TypedConfigModule {
  static forRoot<T extends object>({ schema, load, isGlobal = true }: TypedConfigModuleOptions<T>): DynamicModule {
    return {
      module: TypedConfigModule,
      global: isGlobal,
      providers: [{ provide: schema, useFactory: () => validateConfig(schema, load ? load() : process.env) }],
      exports: [schema],
    };
  }
}
