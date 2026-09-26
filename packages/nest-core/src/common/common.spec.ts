import { Expose } from 'class-transformer';

import { BaseSerializer, PaginationQueryDto } from './base';
import { RequestIdMiddleware } from './middleware';
import { AppendMetadata, defaultValue, getHeader, isPlainObject, safeJsonParse } from './utils';

describe('RequestIdMiddleware', () => {
  const run = (headers: Record<string, string> = {}, options = {}) => {
    const req = { headers: { ...headers } } as { headers: Record<string, string>; id?: string };
    const res = { setHeader: jest.fn() };
    const next = jest.fn();
    new RequestIdMiddleware({ generate: () => 'generated', ...options }).use(req, res, next);
    return { req, res, next };
  };

  it('generates an id and echoes it', () => {
    const { req, res, next } = run();
    expect(req.id).toBe('generated');
    expect(req.headers['x-request-id']).toBe('generated');
    expect(res.setHeader).toHaveBeenCalledWith('x-request-id', 'generated');
    expect(next).toHaveBeenCalled();
  });

  it('reuses a safe incoming id but never an unsafe one', () => {
    expect(run({ 'x-request-id': 'abc-123' }).req.id).toBe('abc-123');
    expect(run({ 'x-request-id': 'evil\ninjected' }).req.id).toBe('generated');
    expect(run({ 'x-request-id': 'abc-123' }, { trustIncoming: false }).req.id).toBe('generated');
  });
});

describe('BaseSerializer', () => {
  class UserSerializer extends BaseSerializer {
    @Expose() name!: string;
  }

  it('keeps only exposed fields', () => {
    expect({ ...UserSerializer.from({ id: '1', name: 'Ada', password: 'x' }) }).toEqual({ id: '1', name: 'Ada' });
  });
});

describe('PaginationQueryDto', () => {
  it('computes skip and builds a page', () => {
    const query = Object.assign(new PaginationQueryDto(), { page: 3, limit: 10 });
    expect(query.skip).toBe(20);
    expect(query.paginate(['a'], 21).meta).toEqual({ page: 3, limit: 10, total: 21, pages: 3 });
  });
});

describe('utils', () => {
  it('getHeader is case-insensitive and takes the first repeated value', () => {
    expect(getHeader({ headers: { 'x-a': ['1', '2'] } }, 'X-A')).toBe('1');
    expect(getHeader({ headers: {} }, 'x-a')).toBeUndefined();
  });

  it('isPlainObject / safeJsonParse / defaultValue', () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject(new Date())).toBe(false);
    expect(safeJsonParse('{bad', 'fallback')).toBe('fallback');
    expect(defaultValue(5)({ value: undefined })).toBe(5);
    expect(defaultValue(() => 7)({ value: null })).toBe(7);
  });

  it('AppendMetadata accumulates values', () => {
    class Target {
      @AppendMetadata('k', 1)
      @AppendMetadata('k', 2)
      method(): void {}
    }
    expect(Reflect.getMetadata('k', Target.prototype.method)).toEqual([2, 1]);
  });
});
