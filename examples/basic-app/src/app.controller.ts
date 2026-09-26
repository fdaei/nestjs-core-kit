import { CurrentUser, type Principal, Public, RawResponse } from '@my-org/nest-core';
import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Liveness probe: public and not wrapped in the response envelope. */
  @Public()
  @RawResponse()
  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  /** Any authenticated caller. */
  @Get('me')
  me(@CurrentUser() user: Principal): Principal {
    return { id: user.id, roles: user.roles };
  }
}
