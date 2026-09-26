import { Body, Controller, Get, type INestApplication, Injectable, Param, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Expose } from 'class-transformer';
import { IsDefined, IsString, MinLength } from 'class-validator';
import { sign } from 'jsonwebtoken';
import request from 'supertest';

import {
  BaseSerializer,
  CheckPolicies,
  CurrentUser,
  createPermissionDecorator,
  createValidationPipe,
  JwtStrategy,
  NestCoreModule,
  NotFoundError,
  type Principal,
  Public,
  RawResponse,
  Roles,
  Serialize,
  TypedConfigModule,
} from '../src';

const SECRET = 'integration-secret-0123456789';

class TestConfig {
  @IsDefined() @IsString() JWT_SECRET!: string;
}

@Injectable()
class TestJwtStrategy extends JwtStrategy {
  constructor(config: TestConfig) {
    super({ secretOrPublicKey: config.JWT_SECRET });
  }
}

class CreateNoteDto {
  @IsString() @MinLength(3) title!: string;
}

class NoteSerializer extends BaseSerializer {
  @Expose() title!: string;
}

const NotePermission = createPermissionDecorator('notes', ['read', 'create']);

@Controller('notes')
class NotesController {
  private readonly notes = [{ id: '1', title: 'hello', ownerId: 'alice', internal: 'secret' }];

  @Public() @RawResponse() @Get('/health') health(): string {
    return 'ok';
  }

  @NotePermission('read') @Serialize(NoteSerializer) @Get(':id') findOne(@Param('id') id: string) {
    const note = this.notes.find((item) => item.id === id);
    if (!note) throw new NotFoundError('Note not found', { code: 'NOTE_NOT_FOUND' });
    return note;
  }

  @NotePermission('create') @Post() create(@Body() dto: CreateNoteDto, @CurrentUser('id') ownerId: string) {
    return { id: '2', title: dto.title, ownerId };
  }

  @Roles('admin') @Get('admin/stats') stats() {
    return { count: this.notes.length };
  }

  @CheckPolicies(({ principal, request }) => request.params?.owner === principal.id)
  @Get('by/:owner')
  byOwner(@Param('owner') owner: string) {
    return this.notes.filter((note) => note.ownerId === owner).length;
  }
}

describe('NestCoreModule (integration)', () => {
  let app: INestApplication;
  const token = (claims: Partial<Principal> & { sub: string }) => `Bearer ${sign(claims, SECRET)}`;
  const reader = token({ sub: 'alice', roles: ['reader'] });
  const admin = token({ sub: 'root', roles: ['admin'] });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        TypedConfigModule.forRoot({ schema: TestConfig, load: () => ({ JWT_SECRET: SECRET }) }),
        NestCoreModule.forRootAsync({
          auth: { strategies: [TestJwtStrategy] },
          interceptors: { response: true, logging: false },
          inject: [TestConfig],
          useFactory: () => ({
            permissions: { roles: { reader: ['notes:read'], admin: ['*'] } },
          }),
        }),
      ],
      controllers: [NotesController],
    }).compile();

    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(createValidationPipe());
    await app.init();
  });

  afterAll(() => app.close());

  it('serves @Public() raw routes and assigns a request id', async () => {
    const res = await request(app.getHttpServer()).get('/notes/health').expect(200);
    expect(res.text).toBe('ok');
    expect(res.headers['x-request-id']).toEqual(expect.any(String));
  });

  it('rejects anonymous requests with the standard error format', async () => {
    const res = await request(app.getHttpServer()).get('/notes/1').set('x-request-id', 'rid-42').expect(401);
    expect(res.body).toEqual({
      error: expect.objectContaining({
        statusCode: 401,
        code: 'UNAUTHENTICATED',
        requestId: 'rid-42',
        path: '/notes/1',
      }),
    });
  });

  it('authenticates, authorizes, serializes and wraps the response', async () => {
    const res = await request(app.getHttpServer()).get('/notes/1').set('authorization', reader).expect(200);
    expect(res.body).toEqual({
      data: { id: '1', title: 'hello' },
      meta: expect.objectContaining({ requestId: expect.any(String) }),
    });
  });

  it('maps application exceptions', async () => {
    const res = await request(app.getHttpServer()).get('/notes/9').set('authorization', reader).expect(404);
    expect(res.body.error).toMatchObject({ code: 'NOTE_NOT_FOUND', message: 'Note not found' });
  });

  it('enforces permissions, roles and policies', async () => {
    const server = app.getHttpServer();
    await request(server).post('/notes').set('authorization', reader).send({ title: 'new' }).expect(403);
    await request(server).get('/notes/admin/stats').set('authorization', reader).expect(403);
    await request(server).get('/notes/admin/stats').set('authorization', admin).expect(200);
    await request(server).get('/notes/by/alice').set('authorization', reader).expect(200);
    await request(server).get('/notes/by/bob').set('authorization', reader).expect(403);
  });

  it('reports validation errors per field', async () => {
    const res = await request(app.getHttpServer())
      .post('/notes')
      .set('authorization', admin)
      .send({ title: 'x', extra: 1 })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'title' }),
        expect.objectContaining({ field: 'extra' }),
      ]),
    );
  });

  it('passes the principal to handlers', async () => {
    const res = await request(app.getHttpServer())
      .post('/notes')
      .set('authorization', admin)
      .send({ title: 'mine' })
      .expect(201);
    expect(res.body.data).toEqual({ id: '2', title: 'mine', ownerId: 'root' });
  });
});
