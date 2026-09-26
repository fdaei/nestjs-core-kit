import { Controller, Get } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { httpContext } from '../../../test/helpers/context';
import { UnauthenticatedError } from '../../exceptions';
import { OptionalAuth, Public, UseAuthStrategies } from '../decorators';
import type { AuthStrategy, Principal } from '../interfaces';
import { AuthGuard } from './auth.guard';

const alice: Principal = { id: 'alice', roles: ['admin'] };

function strategy(name: string, result: Principal | null | Error): AuthStrategy & { authenticate: jest.Mock } {
  return {
    name,
    authenticate: jest.fn(() => {
      if (result instanceof Error) throw result;
      return result;
    }),
  };
}

@Controller()
class TestController {
  @Get() protected(): void {}
  @Public() @Get() open(): void {}
  @OptionalAuth() @Get() optional(): void {}
  @UseAuthStrategies('api-key') @Get() apiKeyOnly(): void {}
}

const ctx = (handler: keyof TestController) =>
  httpContext({ controller: TestController, handler: TestController.prototype[handler] });

describe('AuthGuard', () => {
  const reflector = new Reflector();

  it('lets @Public() routes through without running strategies', async () => {
    const jwt = strategy('jwt', null);
    await expect(new AuthGuard(reflector, [jwt]).canActivate(ctx('open'))).resolves.toBe(true);
    expect(jwt.authenticate).not.toHaveBeenCalled();
  });

  it('stores the principal of the first strategy that authenticates', async () => {
    const first = strategy('jwt', null);
    const second = strategy('api-key', alice);
    const context = ctx('protected');

    await expect(new AuthGuard(reflector, [first, second]).canActivate(context)).resolves.toBe(true);
    expect(context.request).toMatchObject({ user: alice, authStrategy: 'api-key' });
  });

  it('rejects when no strategy recognizes the request', async () => {
    await expect(
      new AuthGuard(reflector, [strategy('jwt', null)]).canActivate(ctx('protected')),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('stops at a strategy that throws for invalid credentials', async () => {
    const failing = strategy('jwt', new UnauthenticatedError('Invalid token'));
    const next = strategy('api-key', alice);
    await expect(new AuthGuard(reflector, [failing, next]).canActivate(ctx('protected'))).rejects.toThrow(
      'Invalid token',
    );
    expect(next.authenticate).not.toHaveBeenCalled();
  });

  it('allows anonymous access on @OptionalAuth() routes', async () => {
    const context = ctx('optional');
    await expect(new AuthGuard(reflector, [strategy('jwt', null)]).canActivate(context)).resolves.toBe(true);
    expect(context.request.user).toBeUndefined();
  });

  it('only runs the strategies named by @UseAuthStrategies()', async () => {
    const jwt = strategy('jwt', alice);
    const apiKey = strategy('api-key', null);
    await expect(new AuthGuard(reflector, [jwt, apiKey]).canActivate(ctx('apiKeyOnly'))).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    expect(jwt.authenticate).not.toHaveBeenCalled();
  });

  it('fails loudly when no strategies are registered', async () => {
    await expect(new AuthGuard(reflector, []).canActivate(ctx('protected'))).rejects.toThrow(/no strategies/);
  });
});
