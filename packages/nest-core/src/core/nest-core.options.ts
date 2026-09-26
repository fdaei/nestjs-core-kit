import type { Type } from '@nestjs/common';

import type { AuthStrategy } from '../auth';
import type { RequestIdOptions } from '../common';
import type { ExceptionsOptions } from '../exceptions';
import type { LoggingOptions } from '../interceptors';
import type { AbilityFactory, PermissionsOptions } from '../permissions';

/**
 * Runtime options: plain values that may come from `forRootAsync({ useFactory })`, e.g. from config.
 */
export interface NestCoreModuleOptions {
  permissions?: PermissionsOptions;
  exceptions?: ExceptionsOptions;
  requestId?: RequestIdOptions;
  logging?: LoggingOptions;
}

/**
 * Structural options: which providers/guards/interceptors exist. They shape the module graph, so they
 * are static even with `forRootAsync` (pass them next to `useFactory`).
 */
export interface NestCoreModuleExtras {
  /** Register the module globally. Default `true`. */
  isGlobal?: boolean;
  auth?: {
    /**
     * Strategies in the order `AuthGuard` tries them. Pass a class to have it built by DI (it may inject
     * config/services and must be `@Injectable()`), or a ready instance.
     */
    strategies?: (Type<AuthStrategy> | AuthStrategy)[];
    /** Register `AuthGuard` as a global guard (then opt out per route with `@Public()`). Default `true`. */
    global?: boolean;
  };
  authorization?: {
    /** Replaces the default `RoleBasedAbilityFactory`. */
    abilityFactory?: Type<AbilityFactory>;
    /** Register `RolesGuard`, `PermissionsGuard` and `PoliciesGuard` globally. Default `true`. */
    global?: boolean;
  };
  /** Register `GlobalExceptionFilter`. Default `true`. */
  exceptionFilter?: boolean;
  interceptors?: {
    /** `LoggingInterceptor`. Default `true`. */
    logging?: boolean;
    /** `SerializationInterceptor` (`@Serialize()`). Default `true`. */
    serialization?: boolean;
    /** `ResponseInterceptor` (`{ data, meta }` envelope). Default `false`. */
    response?: boolean;
  };
  /** Apply `RequestIdMiddleware` to every route. Default `true`. */
  requestId?: boolean;
}

export type ResolvedFeatures = Required<Pick<NestCoreModuleExtras, 'exceptionFilter' | 'requestId'>>;
