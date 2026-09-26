import { createValidationPipe } from '@my-org/nest-core';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';

import { AppModule } from '../src/app.module';

const SECRET = 'example-secret-example-secret-0123456789';

describe('basic-app (e2e)', () => {
  let app: INestApplication;
  const as = (sub: string, ...roles: string[]) =>
    `Bearer ${sign({ roles }, SECRET, { subject: sub, issuer: 'basic-app' })}`;

  beforeAll(async () => {
    Object.assign(process.env, { JWT_SECRET: SECRET, JWT_ISSUER: 'basic-app', NODE_ENV: 'test' });
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(createValidationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  it('GET /health is public and unwrapped', async () => {
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
  });

  it('GET /me requires a token', async () => {
    const res = await request(app.getHttpServer()).get('/me').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');

    const me = await request(app.getHttpServer()).get('/me').set('authorization', as('bob', 'viewer')).expect(200);
    expect(me.body.data).toEqual({ id: 'bob', roles: ['viewer'] });
  });

  it('lists articles with pagination metadata and serialized fields', async () => {
    const res = await request(app.getHttpServer())
      .get('/articles?page=1&limit=10')
      .set('authorization', as('bob', 'viewer'))
      .expect(200);

    expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 1, pages: 1 });
    expect(res.body.data[0]).toEqual({
      id: '1',
      title: 'Hello kit',
      body: 'First post',
      authorId: 'alice',
      published: true,
    });
  });

  it('runs the full article lifecycle through roles, permissions and policies', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/articles')
      .set('authorization', as('bob', 'viewer'))
      .send({ title: 'Nope', body: 'x' })
      .expect(403);

    const created = await request(server)
      .post('/articles')
      .set('authorization', as('carol', 'author'))
      .send({ title: 'Draft', body: 'Text' })
      .expect(201);
    const id: string = created.body.data.id;

    // Only the author (or a moderator) may edit.
    await request(server)
      .patch(`/articles/${id}`)
      .set('authorization', as('dave', 'author'))
      .send({ title: 'Hijack' })
      .expect(403);
    await request(server)
      .patch(`/articles/${id}`)
      .set('authorization', as('carol', 'author'))
      .send({ title: 'Final' })
      .expect(200);

    // Publishing needs the editor role.
    await request(server).post(`/articles/${id}/publish`).set('authorization', as('carol', 'author')).expect(403);
    await request(server).post(`/articles/${id}/publish`).set('authorization', as('erin', 'editor')).expect(200);

    const again = await request(server)
      .post(`/articles/${id}/publish`)
      .set('authorization', as('erin', 'editor'))
      .expect(422);
    expect(again.body.error.code).toBe('ARTICLE_ALREADY_PUBLISHED');

    // Admin is a super role.
    await request(server).delete(`/articles/${id}`).set('authorization', as('root', 'admin')).expect(204);
    const gone = await request(server).get(`/articles/${id}`).set('authorization', as('root', 'admin')).expect(404);
    expect(gone.body.error.code).toBe('ARTICLE_NOT_FOUND');
  });

  it('rejects invalid input with per-field details', async () => {
    const res = await request(app.getHttpServer())
      .post('/articles')
      .set('authorization', as('carol', 'author'))
      .send({ title: 'x' })
      .expect(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'title' }), expect.objectContaining({ field: 'body' })]),
    );
  });
});
