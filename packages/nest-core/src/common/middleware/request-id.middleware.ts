import { randomUUID } from 'node:crypto';

import { Inject, Injectable, type NestMiddleware, Optional } from '@nestjs/common';

import { REQUEST_ID_HEADER } from '../constants';
import type { HttpRequestLike } from '../types';
import { getHeader } from '../utils';

export const REQUEST_ID_OPTIONS = Symbol('REQUEST_ID_OPTIONS');

export interface RequestIdOptions {
  /** Header read from the incoming request and echoed on the response. Default `x-request-id`. */
  header?: string;
  /** Accept an id sent by the client/upstream proxy. Default `true`. */
  trustIncoming?: boolean;
  /** Id generator. Default `crypto.randomUUID`. */
  generate?: () => string;
}

interface ResponseLike {
  setHeader?(name: string, value: string): unknown;
  header?(name: string, value: string): unknown;
}

const SAFE_ID = /^[\w.:-]{1,128}$/;

/**
 * Assigns a correlation id to every request (`req.id`) and echoes it on the response.
 * Runs as middleware so the id exists before guards, and is available to the exception filter.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware<HttpRequestLike, ResponseLike> {
  private readonly header: string;
  private readonly trustIncoming: boolean;
  private readonly generate: () => string;

  constructor(@Optional() @Inject(REQUEST_ID_OPTIONS) options: RequestIdOptions = {}) {
    this.header = (options.header ?? REQUEST_ID_HEADER).toLowerCase();
    this.trustIncoming = options.trustIncoming ?? true;
    this.generate = options.generate ?? randomUUID;
  }

  use(req: HttpRequestLike, res: ResponseLike, next: () => void): void {
    const incoming = this.trustIncoming ? getHeader(req, this.header) : undefined;
    // Never reflect arbitrary client input into logs/headers.
    const id = incoming && SAFE_ID.test(incoming) ? incoming : this.generate();

    req.id = id;
    req.headers[this.header] = id;
    if (typeof res.setHeader === 'function') res.setHeader(this.header, id);
    else if (typeof res.header === 'function') res.header(this.header, id);

    next();
  }
}

/** Reads the correlation id assigned by `RequestIdMiddleware`, falling back to the raw header. */
export function getRequestId(req: HttpRequestLike, header: string = REQUEST_ID_HEADER): string | undefined {
  return typeof req.id === 'string' ? req.id : getHeader(req, header);
}
