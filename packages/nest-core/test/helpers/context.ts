import type { ExecutionContext, Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';

import type { HttpRequestLike } from '../../src/common';

export interface MockHttp {
  request?: Partial<HttpRequestLike> & Record<string, unknown>;
  response?: Record<string, unknown>;
  controller?: Type<unknown>;
  handler?: (...args: never[]) => unknown;
}

class DefaultController {
  handler(): void {}
}

/** Real `ExecutionContext` for an HTTP request, routed to `controller.handler`. */
export function httpContext({
  request = {},
  response = {},
  controller = DefaultController,
  handler = DefaultController.prototype.handler,
}: MockHttp = {}): ExecutionContext & { request: HttpRequestLike } {
  const req = { headers: {}, method: 'GET', url: '/', ...request } as HttpRequestLike;
  const host = new ExecutionContextHost([req, response, () => undefined], controller, handler);
  host.setType('http');
  return Object.assign(host, { request: req });
}
