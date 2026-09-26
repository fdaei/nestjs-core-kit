import { BadRequestException, HttpStatus, Logger } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, type Observable } from 'rxjs';

import { ErrorResponseFormatter, codeForStatus } from './error-response.formatter';
import { GlobalExceptionFilter } from './global-exception.filter';
import { ConflictError, NotFoundError, ValidationFailedError } from './http.exceptions';
import { mongoDuplicateKeyMapper } from './mappers';

describe('ErrorResponseFormatter', () => {
  const formatter = new ErrorResponseFormatter({ mappers: [mongoDuplicateKeyMapper] });
  const request = { headers: {}, method: 'GET', originalUrl: '/articles/1', id: 'rid-1' };

  it('renders application exceptions with their code and details', () => {
    const { status, body } = formatter.format(
      new NotFoundError('Article not found', { code: 'ARTICLE_NOT_FOUND' }),
      request,
    );
    expect(status).toBe(404);
    expect(body.error).toEqual({
      statusCode: 404,
      code: 'ARTICLE_NOT_FOUND',
      message: 'Article not found',
      path: '/articles/1',
      method: 'GET',
      requestId: 'rid-1',
      timestamp: expect.any(String),
    });
  });

  it('keeps validation details', () => {
    const details = [{ field: 'title', messages: ['title should not be empty'] }];
    expect(formatter.format(new ValidationFailedError(details)).body.error).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      details,
    });
  });

  it("translates Nest's built-in HttpExceptions", () => {
    expect(formatter.resolve(new BadRequestException(['a must be a string']))).toEqual({
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Validation failed',
      details: ['a must be a string'],
    });
    expect(formatter.resolve(new BadRequestException('nope'))).toMatchObject({ message: 'nope' });
  });

  it('applies registered mappers', () => {
    const duplicate = Object.assign(new Error('E11000 duplicate key error'), { code: 11000, keyValue: { email: 'x' } });
    expect(formatter.resolve(duplicate)).toEqual({
      status: HttpStatus.CONFLICT,
      code: 'DUPLICATE_KEY',
      message: 'The email is already in use.',
      details: { field: 'email' },
    });
  });

  it('hides unexpected errors unless exposeInternalErrors is set', () => {
    const boom = new Error('db password is hunter2');
    expect(formatter.format(boom).body.error).toMatchObject({ statusCode: 500, message: 'Internal server error' });
    expect(formatter.format(boom).body.error.stack).toBeUndefined();

    const verbose = new ErrorResponseFormatter({ exposeInternalErrors: true }).format(boom).body.error;
    expect(verbose).toMatchObject({ message: 'db password is hunter2', stack: expect.any(String) });
  });

  it('derives codes from statuses', () => {
    expect(codeForStatus(422)).toBe('UNPROCESSABLE_ENTITY');
    expect(codeForStatus(599)).toBe('HTTP_599');
  });
});

describe('mongoDuplicateKeyMapper', () => {
  it('parses the field from the message when structured fields are missing', () => {
    const error = {
      message: 'E11000 duplicate key error collection: app.users index: phone_1 dup key: { phone: "1" }',
    };
    expect(mongoDuplicateKeyMapper(error)).toMatchObject({ details: { field: 'phone' } });
  });

  it('ignores other errors', () => {
    expect(mongoDuplicateKeyMapper(new ConflictError())).toBeUndefined();
    expect(mongoDuplicateKeyMapper('E11000')).toBeUndefined();
  });
});

describe('GlobalExceptionFilter', () => {
  const reply = jest.fn();
  const adapterHost = { httpAdapter: { reply } } as unknown as HttpAdapterHost;
  const filter = new GlobalExceptionFilter(adapterHost);

  beforeEach(() => {
    reply.mockReset();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'debug').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  function host(type: string, request: object = { headers: {}, url: '/x', method: 'POST' }) {
    const response = {};
    const context = new ExecutionContextHost([request, response]);
    context.setType(type);
    return { context, response };
  }

  it('replies over HTTP through the platform adapter', () => {
    const { context, response } = host('http');
    filter.catch(new NotFoundError(), context);
    expect(reply).toHaveBeenCalledWith(
      response,
      { error: expect.objectContaining({ statusCode: 404, code: 'NOT_FOUND', path: '/x' }) },
      404,
    );
  });

  it('logs unexpected errors with their stack', () => {
    const { context } = host('http');
    filter.catch(new TypeError('undefined is not a function'), context);
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      expect.stringContaining('undefined is not a function'),
      expect.stringContaining('TypeError'),
    );
    expect(reply).toHaveBeenCalledWith(expect.anything(), expect.anything(), 500);
  });

  it('re-emits RPC errors as the error body', async () => {
    const { context } = host('rpc', { pattern: 'x' });
    const result = filter.catch(new ConflictError('taken'), context) as Observable<never>;
    await expect(lastValueFrom(result)).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT', message: 'taken' });
  });

  it('returns the exception for GraphQL so the transport formats it', () => {
    const error = new NotFoundError();
    expect(filter.catch(error, host('graphql').context)).toBe(error);
  });
});
