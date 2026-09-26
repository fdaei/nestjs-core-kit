import { type CallHandler, Logger, NotFoundException, StreamableFile } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Expose } from 'class-transformer';
import { lastValueFrom, of, throwError } from 'rxjs';

import { httpContext } from '../../test/helpers/context';
import { BaseSerializer } from '../common';
import { RawResponse, Serialize } from './decorators';
import { LoggingInterceptor } from './logging.interceptor';
import { ResponseInterceptor } from './response.interceptor';
import { SerializationInterceptor } from './serialization.interceptor';

class UserSerializer extends BaseSerializer {
  @Expose() email!: string;
}

class Routes {
  @Serialize(UserSerializer) serialized(): void {}
  plain(): void {}
  @RawResponse() raw(): void {}
}

const reflector = new Reflector();
const handle = (value: unknown): CallHandler => ({ handle: () => of(value) });
const ctx = (handler: keyof Routes, request = {}) =>
  httpContext({ controller: Routes, handler: Routes.prototype[handler], request, response: { statusCode: 200 } });

describe('SerializationInterceptor', () => {
  const interceptor = new SerializationInterceptor(reflector);
  const user = { id: '1', email: 'a@b.c', passwordHash: 'secret' };

  it('strips fields that are not exposed', async () => {
    const result = await lastValueFrom(interceptor.intercept(ctx('serialized'), handle(user)));
    expect(result).toEqual({ id: '1', email: 'a@b.c' });
  });

  it('maps arrays and paginated results item by item', async () => {
    await expect(lastValueFrom(interceptor.intercept(ctx('serialized'), handle([user])))).resolves.toEqual([
      { id: '1', email: 'a@b.c' },
    ]);

    const page = { items: [user], meta: { page: 1, limit: 20, total: 1, pages: 1 } };
    await expect(lastValueFrom(interceptor.intercept(ctx('serialized'), handle(page)))).resolves.toEqual({
      items: [{ id: '1', email: 'a@b.c' }],
      meta: page.meta,
    });
  });

  it('leaves routes without @Serialize() and nullish results untouched', async () => {
    await expect(lastValueFrom(interceptor.intercept(ctx('plain'), handle(user)))).resolves.toBe(user);
    await expect(lastValueFrom(interceptor.intercept(ctx('serialized'), handle(null)))).resolves.toBeNull();
  });
});

describe('ResponseInterceptor', () => {
  const interceptor = new ResponseInterceptor(reflector);

  it('wraps data with request metadata', async () => {
    const result = await lastValueFrom(interceptor.intercept(ctx('plain', { id: 'rid-1' }), handle({ ok: true })));
    expect(result).toEqual({ data: { ok: true }, meta: { requestId: 'rid-1', timestamp: expect.any(String) } });
  });

  it('lifts pagination metadata', async () => {
    const page = { items: [1, 2], meta: { page: 2, limit: 2, total: 6, pages: 3 } };
    await expect(lastValueFrom(interceptor.intercept(ctx('plain'), handle(page)))).resolves.toEqual({
      data: [1, 2],
      meta: expect.objectContaining({ page: 2, total: 6, pages: 3 }),
    });
  });

  it('skips @RawResponse() routes and files', async () => {
    await expect(lastValueFrom(interceptor.intercept(ctx('raw'), handle('pong')))).resolves.toBe('pong');
    const file = new StreamableFile(Buffer.from('x'));
    await expect(lastValueFrom(interceptor.intercept(ctx('plain'), handle(file)))).resolves.toBe(file);
  });

  it('normalizes undefined to null', async () => {
    await expect(lastValueFrom(interceptor.intercept(ctx('plain'), handle(undefined)))).resolves.toMatchObject({
      data: null,
    });
  });
});

describe('LoggingInterceptor', () => {
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('logs method, path, status, request id and user', async () => {
    const context = ctx('plain', { method: 'GET', originalUrl: '/articles', id: 'rid-9', user: { id: 'u1' } });
    await lastValueFrom(new LoggingInterceptor().intercept(context, handle('ok')));
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^GET \/articles 200 [\d.]+ms rid=rid-9 user=u1$/));
  });

  it('logs client errors as warnings with their status', async () => {
    const failing: CallHandler = { handle: () => throwError(() => new NotFoundException()) };
    await expect(
      lastValueFrom(new LoggingInterceptor().intercept(ctx('plain', { url: '/x' }), failing)),
    ).rejects.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('/x 404'));
  });

  it('skips ignored paths', async () => {
    await lastValueFrom(new LoggingInterceptor().intercept(ctx('plain', { url: '/health/live' }), handle('ok')));
    expect(log).not.toHaveBeenCalled();
  });
});
