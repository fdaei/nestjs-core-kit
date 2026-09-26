# @my-org/nest-core

A reusable enterprise-grade NestJS foundation containing authentication, authorization, policies, interceptors,
exception handling and configuration utilities.

One module import gives a new NestJS service the plumbing every service ends up rebuilding. You get pluggable
authentication, role, permission and policy checks, one consistent error format, response serialization, request
correlation and fail-fast typed configuration. Your business logic stays in your application.

```ts
@Controller('articles')
export class ArticlesController {
  @ArticlePermission('update') // articles:update
  @CheckPolicies(ArticleAuthorPolicy) // ...and only the author may edit
  @Serialize(ArticleSerializer) // only @Expose()d fields leave the API
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateArticleDto, @CurrentUser() user: Principal) {}
}
```

## Features

- **Authentication**: a global `AuthGuard` over a chain of pluggable strategies. It ships with `JwtStrategy`,
  `BearerTokenStrategy` and `ApiKeyStrategy`, plus `@Public()`, `@OptionalAuth()` and `@CurrentUser()`.
- **Authorization**: role, permission and policy guards share one per-request `Ability`. Permissions support
  wildcards (`articles:*`, `*:read`, `*`), you can declare super roles, and you can create type-safe permission
  decorators per resource.
- **Policies**: fine-grained checks as inline callbacks or injectable classes, which can load the resource they protect.
- **Exception handling**: a global filter with one error format, stable error codes, typed application exceptions,
  pluggable mappers for third-party errors, and internal errors hidden in production.
- **Interceptors**: DTO-based response serialization, an optional `{ data, meta }` envelope with pagination
  metadata, and structured request logging.
- **Configuration**: environment variables validated into an injectable, typed, frozen class at startup, plus
  lightweight `env.*` readers.
- **Validation**: a `ValidationPipe` with safe defaults and per-field error details.
- **Request IDs**: an `x-request-id` is accepted or generated for every request and echoed in responses, logs and errors.
- Strictly typed, with no `any` in the public API and no circular imports. Error replies go through Nest's HTTP
  adapter; the package is tested on Express.

## Installation

```bash
npm install @my-org/nest-core
```

Peer dependencies, which a NestJS app already has:

```bash
npm install @nestjs/common@^11 @nestjs/core@^11 class-validator class-transformer reflect-metadata rxjs
```

Requires Node.js ≥ 20.11 and NestJS 11.

## Quick Start

```ts
// app.config.ts
import { IsString, MinLength, IsInt } from 'class-validator';

export class AppConfig {
  @IsInt() PORT: number = 3000;
  @IsString() @MinLength(32) JWT_SECRET!: string;
}
```

```ts
// app-jwt.strategy.ts
import { Injectable } from '@nestjs/common';
import { JwtStrategy } from '@my-org/nest-core';

@Injectable()
export class AppJwtStrategy extends JwtStrategy {
  constructor(config: AppConfig) {
    super({ secretOrPublicKey: config.JWT_SECRET, issuer: 'my-app' });
  }
}
```

```ts
// app.module.ts
import { NestCoreModule, TypedConfigModule } from '@my-org/nest-core';

@Module({
  imports: [
    TypedConfigModule.forRoot({ schema: AppConfig }),
    NestCoreModule.forRoot({
      auth: { strategies: [AppJwtStrategy] },
      permissions: {
        roles: { viewer: ['articles:read'], editor: ['articles:*'] },
        superRoles: ['admin'],
      },
    }),
  ],
})
export class AppModule {}
```

```ts
// main.ts
const app = await NestFactory.create(AppModule);
app.useGlobalPipes(createValidationPipe());
await app.listen(app.get(AppConfig).PORT);
```

Every route now requires a valid JWT unless it is marked `@Public()`. Errors come back in the standard format, and
each request carries an `x-request-id`. A complete, runnable app lives in [`examples/basic-app`](examples/basic-app).

### Module options

`forRoot()` takes everything in one object. `forRootAsync()` separates the **structural** options, which must be
static because they decide which providers exist, from the **runtime** options, which can come from a factory:

```ts
NestCoreModule.forRootAsync({
  // structural
  auth: { strategies: [AppJwtStrategy, PartnerApiKeyStrategy], global: true },
  authorization: { abilityFactory: DbAbilityFactory, global: true },
  interceptors: { logging: true, serialization: true, response: true },
  exceptionFilter: true,
  requestId: true,
  isGlobal: true,
  // runtime
  inject: [AppConfig],
  useFactory: (config: AppConfig) => ({
    permissions: { roles: ROLES, superRoles: ['admin'] },
    exceptions: { exposeInternalErrors: config.NODE_ENV !== 'production', mappers: [mongoDuplicateKeyMapper] },
    requestId: { header: 'x-request-id', trustIncoming: true },
    logging: { level: 'log', ignorePaths: ['/health'] },
  }),
});
```

| Option                         | Default          | Effect                                                        |
| ------------------------------ | ---------------- | ------------------------------------------------------------- |
| `auth.strategies`              | `[]`             | Strategy classes (built by DI) or instances, tried in order   |
| `auth.global`                  | `true`           | Register `AuthGuard` globally (if strategies are given)       |
| `authorization.abilityFactory` | role-map factory | How a principal's `Ability` is built                          |
| `authorization.global`         | `true`           | Register `RolesGuard`, `PermissionsGuard` and `PoliciesGuard` |
| `exceptionFilter`              | `true`           | Register `GlobalExceptionFilter`                              |
| `interceptors.logging`         | `true`           | One log line per request                                      |
| `interceptors.serialization`   | `true`           | Enable `@Serialize()`                                         |
| `interceptors.response`        | `false`          | Wrap responses as `{ data, meta }`                            |
| `requestId`                    | `true`           | Apply `RequestIdMiddleware` to all routes                     |

## Authentication

### Guards

`AuthGuard` runs the registered strategies **in order**:

- The first strategy that returns a principal wins, and the principal is stored on `request.user`.
- A strategy returns `null` when the request carries no credentials it understands, and the next strategy is tried.
- A strategy throws (usually `UnauthenticatedError`) when credentials are present but invalid. That stops the
  chain with a `401`.

With `auth.global: false`, apply the guard where it is needed with `@Auth()` or `@UseGuards(AuthGuard)`.

### Decorators

| Decorator                               | Purpose                                                         |
| --------------------------------------- | --------------------------------------------------------------- |
| `@Public()`                             | Skip authentication for a route or controller                   |
| `@OptionalAuth()`                       | Authenticate if credentials are sent; allow anonymous otherwise |
| `@UseAuthStrategies('api-key')`         | Restrict a route to specific strategies                         |
| `@Auth(...strategies)`                  | Apply `AuthGuard` locally (when it is not global)               |
| `@CurrentUser()` / `@CurrentUser('id')` | Inject the principal or one of its fields                       |

### Built-in strategies

| Strategy              | Credential                      | Notes                                                                                      |
| --------------------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| `JwtStrategy`         | `Authorization: Bearer <jwt>`   | Pinned algorithms (default `HS256`), `issuer`, `audience`, `clockTolerance`, `toPrincipal` |
| `BearerTokenStrategy` | `Authorization: Bearer <token>` | Abstract: implement `validate(token)` for opaque or session tokens                         |
| `ApiKeyStrategy`      | `x-api-key` (configurable)      | Abstract: implement `validateKey(key)`; use `safeCompare()` for static keys                |

By default `JwtStrategy` maps `sub` → `id`, `roles` → `roles`, and `permissions` (or the space-separated `scope`) →
`permissions`.

### Extending authentication

Implement `AuthStrategy` for any other mechanism, such as sessions, mTLS headers from a gateway, or a remote
introspection endpoint:

```ts
@Injectable()
export class IntrospectionStrategy extends BearerTokenStrategy {
  readonly name = 'introspection';

  constructor(private readonly idp: IdentityProviderClient) {
    super();
  }

  protected async validate(token: string): Promise<Principal> {
    const result = await this.idp.introspect(token);
    if (!result.active) throw new UnauthenticatedError('Token revoked', { code: 'TOKEN_REVOKED' });
    return { id: result.sub, roles: result.roles, claims: result };
  }
}
```

Extend `Principal` for app-specific claims: `interface AppUser extends Principal { tenantId: string }`.

## Authorization & Policies

Authorization metadata is declarative, and the global guards enforce it. Stacked decorators, including class-level
plus method-level ones, are combined with **AND**.

### Roles

```ts
@Roles('editor', 'admin') // any of these roles
@Post(':id/publish')
publish() {}
```

### Permissions

Permissions are `resource:action` strings. A grant may use `*` in either segment.

```ts
@RequirePermissions('articles:update', 'articles:publish') // all of them
@RequireAnyPermission('reports:read', 'reports:export')    // at least one
```

Create a type-safe decorator per resource, so that misspelled actions fail to compile:

```ts
export const ArticlePermission = createPermissionDecorator('articles', ['read', 'create', 'update', 'publish']);

@ArticlePermission('publish') // requires articles:publish
@ArticlePermission('pubish')  // ✗ compile error
```

The default `RoleBasedAbilityFactory` computes effective permissions as the principal's direct `permissions` plus
the grants of each of its roles (`permissions.roles`). Members of `superRoles` pass every check. To load grants from
a database, a policy service or CASL, provide your own factory:

```ts
@Injectable()
export class DbAbilityFactory extends AbilityFactory {
  constructor(private readonly grants: GrantsRepository) {
    super();
  }

  async createForPrincipal(principal: Principal): Promise<Ability> {
    return new PermissionAbility(await this.grants.forUser(principal.id), principal.roles);
  }
}

NestCoreModule.forRoot({ authorization: { abilityFactory: DbAbilityFactory } });
```

The ability is built **once per request** and shared by all guards. Inject it with `@CurrentAbility()` to filter
data by what the caller may see.

### Policy checks

Policies express rules that depend on the request or the resource. A policy can be an inline callback, an
instance, or an injectable class that is resolved from DI:

```ts
@Injectable()
export class ArticleAuthorPolicy implements IPolicyHandler {
  constructor(private readonly articles: ArticlesService) {}

  handle({ principal, ability, request }: PolicyContext): boolean {
    if (ability.can('moderate', 'articles')) return true;
    return this.articles.get(request.params!.id).authorId === principal.id;
  }
}

@CheckPolicies(ArticleAuthorPolicy, ({ ability }) => ability.can('update', 'articles'))
@Patch(':id')
update() {}
```

Guards run in this order: `AuthGuard` → `RolesGuard` → `PermissionsGuard` → `PoliciesGuard`. A route that declares
authorization metadata but has no authenticated user gets a `401`. A route that fails a check gets a `403` with code
`INSUFFICIENT_ROLE`, `INSUFFICIENT_PERMISSIONS` or `POLICY_DENIED`.

## Exception Handling

### Global filter

`GlobalExceptionFilter` catches everything:

- **HTTP**: replies through the active platform adapter, which can be Express or Fastify.
- **RPC**: re-emits the error body for the transport to serialize.
- **GraphQL/WS**: returns the exception untouched, so the transport's own formatter applies.

Unexpected errors (`5xx`) are logged with their stack. Clients only see `Internal server error`, unless
`exceptions.exposeInternalErrors` is enabled, which adds the real message and stack. Enable it for development only.

### Error format

```json
{
  "error": {
    "statusCode": 404,
    "code": "ARTICLE_NOT_FOUND",
    "message": "Article 42 not found",
    "details": { "id": "42" },
    "path": "/articles/42",
    "method": "GET",
    "requestId": "7b0c6a9e-2c1f-4f7e-9d0a-5b1d3c2e8f10",
    "timestamp": "2026-09-26T10:00:00.000Z"
  }
}
```

Clients should switch on `code`, not on `message`.

### Application exceptions

Throw typed errors from services. Each extends `ApplicationException`, which in turn extends `HttpException`.

| Class                   | Status | Default code              |
| ----------------------- | ------ | ------------------------- |
| `BadRequestError`       | 400    | `BAD_REQUEST`             |
| `ValidationFailedError` | 400    | `VALIDATION_FAILED`       |
| `UnauthenticatedError`  | 401    | `UNAUTHENTICATED`         |
| `ForbiddenError`        | 403    | `FORBIDDEN`               |
| `NotFoundError`         | 404    | `NOT_FOUND`               |
| `ConflictError`         | 409    | `CONFLICT`                |
| `BusinessRuleError`     | 422    | `BUSINESS_RULE_VIOLATION` |
| `TooManyRequestsError`  | 429    | `TOO_MANY_REQUESTS`       |

```ts
throw new NotFoundError(`Article ${id} not found`, { code: 'ARTICLE_NOT_FOUND', details: { id } });
throw new ApplicationException({ status: 402, code: 'PLAN_LIMIT_REACHED', message: 'Upgrade to add more seats' });
```

Nest's built-in exceptions (`NotFoundException`, and so on) also work. Their code is derived from the status
(`NOT_FOUND`).

### Mapping third-party errors

Mappers turn driver or ORM errors into client errors without `try/catch` in every service:

```ts
const prismaUniqueMapper: ExceptionMapper = (e) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
    ? { status: 409, code: 'DUPLICATE_KEY', message: 'Already exists' }
    : undefined;

NestCoreModule.forRoot({ exceptions: { mappers: [mongoDuplicateKeyMapper, prismaUniqueMapper] } });
```

To change the wire format itself, extend `ErrorResponseFormatter` and provide it in place of the default.

## Configuration

Describe configuration once as a class. It is validated at startup, and every problem is reported at once:

```ts
export class AppConfig {
  @IsIn(['development', 'test', 'production']) NODE_ENV = 'development';
  @IsInt() @Min(1) @Max(65535) PORT: number = 3000; // "8080" → 8080
  @IsString() @MinLength(32) JWT_SECRET!: string; // required
  @IsUrl() @IsOptional() PUBLIC_URL?: string;
  @EnvBoolean() @IsBoolean() SWAGGER: boolean = false; // "false" → false (not true!)
  @EnvList() @IsString({ each: true }) CORS_ORIGINS: string[] = [];
}

TypedConfigModule.forRoot({ schema: AppConfig }); // global by default

@Injectable()
export class MailService {
  constructor(private readonly config: AppConfig) {} // typed, frozen
}
```

```
ConfigValidationError: Invalid configuration for AppConfig:
  - PORT: PORT must not be greater than 65535
  - JWT_SECRET: JWT_SECRET must be longer than or equal to 32 characters
```

- Property initializers are defaults.
- Only declared properties are kept, so `PATH`, `HOME` and other unrelated variables never reach the config object.
- Load `.env` files with Node itself (`node --env-file=.env dist/main.js`), or pass `load: () => ({ ... })` to merge
  other sources.

For scripts and module factories that run outside DI, use the lightweight readers:

```ts
import { env, nodeEnv } from '@my-org/nest-core';

const port = env.int('PORT', 3000);
const secret = env.string('JWT_SECRET'); // throws EnvError when missing
const format = env.enum('LOG_FORMAT', ['json', 'pretty'] as const, 'json');
if (nodeEnv().isProduction) {
  /* ... */
}
```

## Architecture

```
packages/nest-core/src
├── auth/            AuthGuard, strategies (JWT, bearer, API key), auth decorators, Principal
├── permissions/     Roles/Permissions/Policies guards, Ability + factory, permission decorators
├── interceptors/    Serialization, response envelope, logging (+ @Serialize, @RawResponse)
├── exceptions/      ApplicationException hierarchy, GlobalExceptionFilter, formatter, mappers
├── config/          TypedConfigModule, validateConfig, env readers, env transform decorators
├── validation/      createValidationPipe()
├── common/          request-id middleware, execution-context helpers, base classes, shared types
├── core/            NestCoreModule: wires the features above
└── index.ts         public API (everything is exported from the package root)
```

The dependency direction is strictly one way, and `npm run check:circular` enforces it:

```
core ─▶ auth, permissions, interceptors, exceptions, config, common
permissions ─▶ auth, exceptions, common
auth ─▶ exceptions, common        validation ─▶ exceptions
exceptions ─▶ common              config ─▶ (nothing)
```

Design principles:

- **Extension through DI, not configuration flags.** Strategies, the ability factory and the error formatter are
  classes you subclass or replace.
- **Opt-out wiring.** Every global guard, filter and interceptor can be switched off, and everything is also usable
  standalone (`@UseGuards(RolesGuard)`, `app.useGlobalFilters(...)`).
- **Transport-agnostic helpers.** `getRequest()` supports HTTP, GraphQL and RPC without depending on
  `@nestjs/graphql` or `@nestjs/microservices`.
- **Secure defaults.** JWT algorithms are pinned, API keys are compared in constant time, request ids are
  sanitized, internal errors are hidden, and request bodies and headers are never logged.

## Development

This repository is an npm workspace: `packages/nest-core` is the library and `examples/basic-app` is the demo.

```bash
npm install            # install all workspaces
npm run build          # build the package, then the example
npm test               # package unit and integration tests, then the example e2e tests
npm run test:cov       # coverage for the package
npm run lint           # ESLint (type-aware)
npm run format         # Prettier
npm run check:circular # fail on circular imports
npm run verify         # everything above, as CI runs it
```

Run the example:

```bash
cd examples/basic-app
cp .env.example .env
npm run build && npm start
TOKEN=$(npm run -s token -- alice editor)
curl -H "authorization: Bearer $TOKEN" localhost:3000/articles
```

## Publishing

1. Update `packages/nest-core/CHANGELOG.md`: move the entries from `[Unreleased]` into a new version section.
2. Bump the version without creating a tag from the workspace:
   `npm version <patch|minor|major> -w @my-org/nest-core --no-git-tag-version`.
3. Commit, then tag `vX.Y.Z` and push the commit and the tag.
4. Run `npm run verify`.
5. Run `npm publish -w @my-org/nest-core`. `prepack` copies this README into the package and builds it, and
   `prepublishOnly` typechecks and tests it. `publishConfig.access` is `public`. Check the tarball first with
   `npm pack -w @my-org/nest-core --dry-run`.

Only `dist/`, `README.md`, `LICENSE` and `CHANGELOG.md` are published.

The project follows [Semantic Versioning](https://semver.org). While the package is `0.x`, minor versions may
contain breaking changes.

## Limitations

- **NestJS 11 only.** NestJS 12 is ESM-only; supporting it needs a dual CJS/ESM build, which is planned.
- **Tested on Express.** The Fastify path uses the same `HttpAdapterHost` API but has no test yet.
- **HTTP-first.** For RPC and GraphQL, authentication reads the request from the payload or context, and the filter
  defers error formatting to the transport. There are no transport-specific strategies, such as NATS header auth.
- **Flat permission model.** `resource:action` strings with segment wildcards. There is no role inheritance and there
  are no attribute conditions such as ownership filters in queries. Put those in policies or a custom
  `AbilityFactory`, for example one backed by CASL.
- **No token issuing.** The kit verifies credentials. Login, refresh tokens and key rotation (JWKS) belong to your
  identity provider or app.

## License

[MIT](LICENSE)
