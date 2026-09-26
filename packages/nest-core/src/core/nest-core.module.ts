import { type DynamicModule, Inject, type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';

import { RequestIdMiddleware } from '../common';
import {
  ASYNC_OPTIONS_TYPE,
  ConfigurableModuleClass,
  NEST_CORE_FEATURES,
  OPTIONS_TYPE,
} from './nest-core.module-definition';
import type { ResolvedFeatures } from './nest-core.options';
import { buildProviders, EXPORTED_TOKENS } from './nest-core.providers';

/**
 * One import that wires authentication, authorization, exception handling, interceptors and request ids.
 *
 * @example
 *   NestCoreModule.forRoot({
 *     auth: { strategies: [AppJwtStrategy] },
 *     permissions: { roles: { admin: ['*'], editor: ['articles:*'] } },
 *   })
 *
 * @example
 *   NestCoreModule.forRootAsync({
 *     auth: { strategies: [AppJwtStrategy] },
 *     inject: [AppConfig],
 *     useFactory: (config: AppConfig) => ({ exceptions: { exposeInternalErrors: !config.isProduction } }),
 *   })
 */
@Module({})
export class NestCoreModule extends ConfigurableModuleClass implements NestModule {
  constructor(@Inject(NEST_CORE_FEATURES) private readonly features: ResolvedFeatures) {
    super();
  }

  static override forRoot(options: typeof OPTIONS_TYPE = {}): DynamicModule {
    return NestCoreModule.extend(super.forRoot(options), options);
  }

  static override forRootAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
    return NestCoreModule.extend(super.forRootAsync(options), options);
  }

  configure(consumer: MiddlewareConsumer): void {
    if (this.features.requestId) consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
  }

  private static extend(
    definition: DynamicModule,
    extras: typeof OPTIONS_TYPE | typeof ASYNC_OPTIONS_TYPE,
  ): DynamicModule {
    return {
      ...definition,
      providers: [...(definition.providers ?? []), ...buildProviders(extras)],
      exports: [...(definition.exports ?? []), ...EXPORTED_TOKENS],
    };
  }
}
