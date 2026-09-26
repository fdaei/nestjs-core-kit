import { Controller, Get } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';

import { httpContext } from '../../../test/helpers/context';
import { AUTH_STRATEGY_NAMES_KEY, IS_PUBLIC_KEY, OPTIONAL_AUTH_KEY } from '../constants';
import { AuthGuard } from '../guards/auth.guard';
import { Auth } from './auth-strategies.decorator';
import { currentUserFactory } from './current-user.decorator';
import { OptionalAuth, Public } from './public.decorator';

@Public()
@Controller()
class PublicController {
  @Get() handler(): void {}
}

class Routes {
  @OptionalAuth() optional(): void {}
  @Auth('jwt', 'api-key') secured(): void {}
}

describe('auth decorators', () => {
  const reflector = new Reflector();

  it('@Public() marks a controller', () => {
    expect(reflector.get(IS_PUBLIC_KEY, PublicController)).toBe(true);
  });

  it('@OptionalAuth() marks a handler', () => {
    expect(reflector.get(OPTIONAL_AUTH_KEY, Routes.prototype.optional)).toBe(true);
  });

  it('@Auth() applies AuthGuard and restricts strategies', () => {
    expect(reflector.get(GUARDS_METADATA, Routes.prototype.secured)).toEqual([AuthGuard]);
    expect(reflector.get(AUTH_STRATEGY_NAMES_KEY, Routes.prototype.secured)).toEqual(['jwt', 'api-key']);
  });

  it('@CurrentUser() returns the principal or one of its fields', () => {
    const context = httpContext({ request: { user: { id: 'u1', roles: ['admin'] } } });
    expect(currentUserFactory(undefined, context)).toEqual({ id: 'u1', roles: ['admin'] });
    expect(currentUserFactory('id', context)).toBe('u1');
    expect(currentUserFactory('id', httpContext())).toBeUndefined();
  });
});
