# Changelog

All notable changes to `@my-org/nest-core` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-09-26

### Added

- Initial package scaffolding: build, lint, format and test tooling.
- `common`: execution-context helpers, request-id middleware, base serializer and pagination DTOs, shared types.
- `auth`: `AuthGuard` over a pluggable `AuthStrategy` chain, `JwtStrategy`, `BearerTokenStrategy`,
  `ApiKeyStrategy`, and the `@Public`, `@OptionalAuth`, `@UseAuthStrategies`, `@Auth`, `@CurrentUser` decorators.
- `permissions`: `RolesGuard`, `PermissionsGuard`, `PoliciesGuard`, a wildcard-aware `PermissionAbility`, the default
  `RoleBasedAbilityFactory`, and the `@Roles`, `@RequirePermissions`, `@RequireAnyPermission`, `@CheckPolicies`,
  `@CurrentAbility` decorators plus `createPermissionDecorator()`.
- `exceptions`: `ApplicationException` and typed HTTP errors with stable error codes.
- `exceptions`: `GlobalExceptionFilter` (Express/Fastify via `HttpAdapterHost`, RPC and GraphQL aware),
  overridable `ErrorResponseFormatter`, pluggable `ExceptionMapper`s and `mongoDuplicateKeyMapper`.
- `interceptors`: `SerializationInterceptor` + `@Serialize`, `ResponseInterceptor` + `@RawResponse`, `LoggingInterceptor`.
- `config`: `TypedConfigModule`, `validateConfig`, `createEnv`/`env` readers, `nodeEnv`, `@EnvBoolean`, `@EnvList`.
- `validation`: `createValidationPipe()` reporting per-field `ValidationFailedError` details.
- `NestCoreModule.forRoot()` / `forRootAsync()` wiring guards, filter, interceptors and request ids.
- Jest unit tests for guards, decorators, strategies, interceptors, the exception filter, config validation and the
  validation pipe, plus an HTTP integration test of `NestCoreModule`.
- `examples/basic-app`: a runnable app demonstrating every feature, with e2e tests.
- README covering setup, authentication, authorization, exception handling, configuration, architecture, development
  and publishing.
- `HttpRequestLike` exposes `params`, `query` and `body` so policies can read route data without casts.
