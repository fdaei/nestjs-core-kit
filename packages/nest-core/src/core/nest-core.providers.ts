import type { Provider, Type } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

import { AUTH_STRATEGIES, AuthGuard, type AuthStrategy } from '../auth';
import { REQUEST_ID_OPTIONS } from '../common';
import { ErrorResponseFormatter, EXCEPTIONS_OPTIONS, GlobalExceptionFilter } from '../exceptions';
import { LOGGING_OPTIONS, LoggingInterceptor, ResponseInterceptor, SerializationInterceptor } from '../interceptors';
import {
  AbilityFactory,
  PERMISSIONS_OPTIONS,
  PermissionsGuard,
  PoliciesGuard,
  RoleBasedAbilityFactory,
  RolesGuard,
} from '../permissions';
import { NEST_CORE_FEATURES, NEST_CORE_OPTIONS } from './nest-core.module-definition';
import type { NestCoreModuleExtras, NestCoreModuleOptions, ResolvedFeatures } from './nest-core.options';

const fromOptions = <K extends keyof NestCoreModuleOptions>(provide: symbol, key: K): Provider => ({
  provide,
  useFactory: (options: NestCoreModuleOptions) => options[key] ?? {},
  inject: [NEST_CORE_OPTIONS],
});

function isStrategyClass(value: Type<AuthStrategy> | AuthStrategy): value is Type<AuthStrategy> {
  return typeof value === 'function';
}

/** Keeps the declared strategy order while letting classes be resolved by DI. */
function strategyProviders(strategies: (Type<AuthStrategy> | AuthStrategy)[]): Provider[] {
  const classes = strategies.filter(isStrategyClass);
  return [
    ...classes,
    {
      provide: AUTH_STRATEGIES,
      useFactory: (...resolved: AuthStrategy[]) =>
        strategies.map((strategy) => (isStrategyClass(strategy) ? resolved[classes.indexOf(strategy)] : strategy)),
      inject: classes,
    },
  ];
}

export function buildProviders(extras: NestCoreModuleExtras): Provider[] {
  const features: ResolvedFeatures = {
    exceptionFilter: extras.exceptionFilter ?? true,
    requestId: extras.requestId ?? true,
  };
  const strategies = extras.auth?.strategies ?? [];
  const interceptors = { logging: true, serialization: true, response: false, ...extras.interceptors };

  const providers: Provider[] = [
    { provide: NEST_CORE_FEATURES, useValue: features },
    fromOptions(PERMISSIONS_OPTIONS, 'permissions'),
    fromOptions(EXCEPTIONS_OPTIONS, 'exceptions'),
    fromOptions(REQUEST_ID_OPTIONS, 'requestId'),
    fromOptions(LOGGING_OPTIONS, 'logging'),
    ...strategyProviders(strategies),
    { provide: AbilityFactory, useClass: extras.authorization?.abilityFactory ?? RoleBasedAbilityFactory },
    ErrorResponseFormatter,
  ];

  // Global guards run in registration order: authenticate first, then coarse-to-fine authorization.
  if (strategies.length && (extras.auth?.global ?? true)) providers.push({ provide: APP_GUARD, useClass: AuthGuard });
  if (extras.authorization?.global ?? true) {
    providers.push(
      { provide: APP_GUARD, useClass: RolesGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
      { provide: APP_GUARD, useClass: PoliciesGuard },
    );
  }

  if (features.exceptionFilter) providers.push({ provide: APP_FILTER, useClass: GlobalExceptionFilter });

  // The first interceptor wraps the others: logging sees the final outcome, serialization runs closest to the handler.
  if (interceptors.logging) providers.push({ provide: APP_INTERCEPTOR, useClass: LoggingInterceptor });
  if (interceptors.response) providers.push({ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor });
  if (interceptors.serialization) providers.push({ provide: APP_INTERCEPTOR, useClass: SerializationInterceptor });

  return providers;
}

/** Tokens other modules may inject (e.g. to use `@UseGuards(AuthGuard)` locally or reuse the formatter). */
export const EXPORTED_TOKENS = [
  NEST_CORE_OPTIONS,
  AUTH_STRATEGIES,
  AbilityFactory,
  ErrorResponseFormatter,
  PERMISSIONS_OPTIONS,
  EXCEPTIONS_OPTIONS,
  REQUEST_ID_OPTIONS,
  LOGGING_OPTIONS,
];
