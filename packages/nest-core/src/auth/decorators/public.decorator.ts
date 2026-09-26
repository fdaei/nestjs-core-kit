import { SetMetadata } from '@nestjs/common';

import { IS_PUBLIC_KEY, OPTIONAL_AUTH_KEY } from '../constants';

/** Skips authentication for a route or controller. */
export const Public = (): ClassDecorator & MethodDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Authenticates when credentials are present but lets anonymous requests through.
 * `@CurrentUser()` is `undefined` for anonymous callers; invalid credentials are still rejected.
 */
export const OptionalAuth = (): ClassDecorator & MethodDecorator => SetMetadata(OPTIONAL_AUTH_KEY, true);
