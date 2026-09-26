import { sign } from 'jsonwebtoken';

import { httpContext } from '../../../test/helpers/context';
import { UnauthenticatedError } from '../../exceptions';
import type { Principal } from '../interfaces';
import { ApiKeyStrategy, safeCompare } from './api-key.strategy';
import { extractBearerToken } from './bearer-token.strategy';
import { JwtStrategy } from './jwt.strategy';

const SECRET = 'test-secret-with-enough-entropy';
const bearer = (token: string) => httpContext({ request: { headers: { authorization: `Bearer ${token}` } } });

describe('extractBearerToken', () => {
  it.each([
    ['Bearer abc', 'abc'],
    ['bearer   abc', 'abc'],
    ['Basic abc', undefined],
    ['Bearer', undefined],
    ['Bearer a b', undefined],
  ])('%s -> %s', (header, expected) => {
    expect(extractBearerToken({ headers: { authorization: header } })).toBe(expected);
  });
});

describe('JwtStrategy', () => {
  const strategy = new JwtStrategy({ secretOrPublicKey: SECRET, issuer: 'tests' });

  it('maps a valid token to a principal', async () => {
    const token = sign({ roles: ['editor'], scope: 'articles:read articles:create' }, SECRET, {
      subject: 'u1',
      issuer: 'tests',
    });
    const context = bearer(token);

    await expect(strategy.authenticate(context.request, context)).resolves.toMatchObject({
      id: 'u1',
      roles: ['editor'],
      permissions: ['articles:read', 'articles:create'],
    });
  });

  it('falls through when there is no bearer token', async () => {
    const context = httpContext();
    await expect(strategy.authenticate(context.request, context)).resolves.toBeNull();
  });

  it('rejects expired tokens with TOKEN_EXPIRED', async () => {
    const token = sign({ exp: Math.floor(Date.now() / 1000) - 60 }, SECRET, { subject: 'u1', issuer: 'tests' });
    const context = bearer(token);
    await expect(strategy.authenticate(context.request, context)).rejects.toMatchObject({
      code: 'TOKEN_EXPIRED',
    });
  });

  it.each([
    ['a wrong signature', sign({}, 'other-secret', { subject: 'u1', issuer: 'tests' })],
    ['a wrong issuer', sign({}, SECRET, { subject: 'u1', issuer: 'someone-else' })],
    ['a disallowed algorithm', sign({}, SECRET, { subject: 'u1', issuer: 'tests', algorithm: 'HS512' })],
    ['no subject', sign({}, SECRET, { issuer: 'tests' })],
  ])('rejects tokens with %s', async (_case, token) => {
    const context = bearer(token);
    await expect(strategy.authenticate(context.request, context)).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});

describe('ApiKeyStrategy', () => {
  class TestKeyStrategy extends ApiKeyStrategy {
    readonly name = 'api-key';
    protected validateKey(key: string): Principal | null {
      return safeCompare(key, 'good-key') ? { id: 'partner' } : null;
    }
  }
  const strategy = new TestKeyStrategy();

  it('authenticates a known key', async () => {
    const context = httpContext({ request: { headers: { 'x-api-key': 'good-key' } } });
    await expect(strategy.authenticate(context.request, context)).resolves.toEqual({ id: 'partner' });
  });

  it('falls through without a key and rejects an unknown key', async () => {
    const none = httpContext();
    await expect(strategy.authenticate(none.request, none)).resolves.toBeNull();

    const bad = httpContext({ request: { headers: { 'x-api-key': 'bad-key' } } });
    await expect(strategy.authenticate(bad.request, bad)).rejects.toMatchObject({ code: 'INVALID_API_KEY' });
  });
});
