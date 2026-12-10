import './timezone';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { wrapInEnvelope } from './common/swagger';
import { ERROR_MESSAGES } from './error-messages';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // 프록시·로드밸런서 뒤에 둘 때 그 단계 수만큼만 X-Forwarded-For를 믿는다 (사용자 IP → Auth 횟수 제한)
  if (process.env.TRUST_PROXY) {
    const hops = Number(process.env.TRUST_PROXY);
    app.set('trust proxy', Number.isNaN(hops) ? process.env.TRUST_PROXY : hops);
  }

  // 요청마다 한 줄: "GET /groups/mine?limit=20 200 12ms". 헤더(토큰)·본문(비밀번호)은 찍지 않는다
  const http = new Logger('HTTP');
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () =>
      http.log(
        `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`,
      ),
    );
    next();
  });

  // 문서: /docs, JSON: /docs-json. 토큰은 Supabase 액세스 토큰
  const config = new DocumentBuilder()
    .setTitle('weus API')
    .setDescription(
      [
        '모든 응답은 { success, timestamp, data } 또는 { success: false, timestamp, error: { code, message } }.',
        '무한 스크롤 목록은 data가 { items, total, nextCursor, isLastPage }. 목록 끝에 닿으면 nextCursor를 cursor로 보내 이어 받고, 받은 items는 앞의 목록 뒤에 붙인다. isLastPage가 true면 더 없다. total은 전체 개수.',
        '로그인이 필요한 API는 Authorization: Bearer <Supabase 액세스 토큰>. 오른쪽 위 Authorize에 토큰을 넣으면 바로 호출해 볼 수 있다.',
      ].join('\n\n'),
    )
    .setVersion('0.0.1')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearer',
    )
    .addTag(
      'auth',
      '이메일 회원가입·로그인·세션 갱신·로그아웃 (뒤에서 Supabase Auth가 처리)',
    )
    .addTag('groups', '그룹 만들기·찾기·상세·수정, 멤버 관리, 그룹 홈')
    .addTag('join-requests', '가입 신청 보내기·취소, 그룹장의 승인·거절')
    .addTag('posts', '그룹 글과 댓글')
    .addTag('group-schedules', '내 그룹들의 공동일정')
    .addTag('schedules', '앱 전체 공동일정 (로그인 없이 조회)')
    .addTag('profiles', '내 프로필')
    .addTag('banners', '홈 배너')
    .build();
  SwaggerModule.setup('docs', app, () =>
    wrapInEnvelope(SwaggerModule.createDocument(app, config), ERROR_MESSAGES),
  );

  await app.listen(process.env.PORT ?? 4000);
}
void bootstrap();
