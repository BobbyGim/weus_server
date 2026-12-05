import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { SupabaseAuthGuard } from './../src/auth/supabase-auth.guard';

// 로그인 토큰 없이 확인하려고 가드를 바꿔 끼운다 (아무 사용자로 통과)
const passGuard = {
  canActivate: (ctx: ExecutionContext) => {
    ctx.switchToHttp().getRequest<{ userId: string }>().userId =
      '00000000-0000-0000-0000-000000000000';
    return true;
  },
};

describe('Cache-Control (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(SupabaseAuthGuard)
      .useValue(passGuard)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it.each([
    ['/groups/categories', 'private, max-age=300'],
    ['/banners', 'private, max-age=60'],
    ['/schedules', 'public, max-age=60'],
  ])('%s → %s', async (path, header) => {
    const res = await request(app.getHttpServer()).get(path).expect(200);
    expect(res.headers['cache-control']).toBe(header);
    expect(res.body).toMatchObject({ success: true });
  });

  it('사용자별 API에는 붙지 않는다', async () => {
    const res = await request(app.getHttpServer())
      .get('/groups/mine')
      .expect(200);
    expect(res.headers['cache-control']).toBeUndefined();
  });

  it('에러 응답에는 붙지 않는다 (에러가 앱에 저장되지 않게)', async () => {
    const err = await request(app.getHttpServer())
      .get('/groups/abc')
      .expect(400);
    expect(err.headers['cache-control']).toBeUndefined();
  });
});
