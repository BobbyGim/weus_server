# weus_server

weus Flutter 앱(`~/Desktop/weus`)의 API 서버. NestJS 11 + Prisma 7 + Supabase(Postgres, Auth).

## Commands

```bash
npm run start:dev   # http://localhost:4000, 문서 http://localhost:4000/docs
npm run db:pull     # DB 스키마 → prisma/schema.prisma + Prisma Client 재생성
npm run lint        # eslint --fix (prettier 포함)
npm test            # 단위 테스트
npm run test:e2e    # 앱 전체를 띄우는 테스트 (실제 DB에 붙는다)
npm run build
```

## 꼭 지킬 것

- **로그인은 Supabase Auth가 한다.** Nest는 `/auth/*`(가입·로그인·갱신·로그아웃)로 Supabase Auth REST를 감싸기만 하고, 비밀번호·토큰을 저장하거나 JWT를 직접 만들지 않는다. 다른 API는 `SupabaseAuthGuard`가 Supabase 토큰을 검증(JWKS, ES256)하고, 사용자 id는 `@CurrentUserId()`.
- **Auth 횟수 제한은 IP 기준이다.** Nest가 대신 부르면 서버 IP 하나로 묶이므로, 운영에서는 `SUPABASE_SECRET_KEY` + 대시보드 "Enable IP address forwarding"을 켜서 사용자 IP(`Sb-Forwarded-For`)로 제한받게 한다. 프록시 뒤면 `TRUST_PROXY`도 설정.
- **앱의 Supabase RPC는 지웠다** (Flutter 앱이 모두 Nest로 옮겨 감). 정의는 `prisma/dropped-rpcs.sql`에 백업. 그룹 테이블 6개(`groups`, `group_members`, `group_join_requests`, `group_posts`, `group_post_comments`, `group_schedules`)의 RLS 정책과 그 정책이 쓰던 `is_group_member`·`is_group_owner`도 지웠다 (RLS는 켜 둔 채라 REST 직접 접근은 모두 막힌다). 남은 함수는 트리거가 쓰는 `random_nickname`, 이벤트 트리거 `rls_auto_enable`, 아래 트리거들이다. 테이블·트리거·RLS 설정은 지우지 않는다.
- **DB 마이그레이션은 이 레포의 `supabase/migrations`에서만 한다** (weus 앱에는 두지 않는다). `prisma migrate`는 쓰지 않는다. 새 SQL은 `supabase/migrations/<YYYYMMDDHHMMSS>_<이름>.sql`로 `begin; … commit;` 안에 쓰고 DB에 적용한 뒤 `npm run db:pull`.
- **DB는 dev·staging·prod가 하나다** (`vbuvsjqozztjfbjfbiwk`). 쓰기를 확인할 때는 트랜잭션 안에서 하고 롤백한다.
- **Prisma는 `postgres` 롤로 붙어 RLS가 적용되지 않는다.** 권한(멤버인지, 그룹장인지, 본인인지)은 application 레이어에서 직접 확인한다. 옮기는 기능은 원래 RLS 정책·RPC의 조건을 그대로 코드로 옮긴다.
- **DB 트리거는 DB에 둔다**: `handle_new_user`, `prevent_identity_linking`(Auth가 만드는 데이터), `sync_group_member_count`, `check_group_categories`, `check_group_comment`, `set_updated_at`(무결성). 트리거가 `raise exception '<코드>'`하면 레포지토리에서 도메인 에러로 바꾼다.

## 버전 고정

Nest 11에 맞춰 고정했다. 최신으로 올리지 말 것.

| 패키지 | 버전 | 이유 |
|---|---|---|
| `@nestjs/swagger` | 11 | 12는 Nest 12 전용 |
| `@nestjs/config` | 4 | 12는 ESM 전용이라 Jest가 못 읽는다 |
| `jose` | 5 | 6은 ESM 전용이라 Jest가 못 읽는다 |
| `@nestjs/schedule` | 6 | 12는 ESM 전용이라 Jest가 못 읽는다 |

## 더 자세한 규칙

- 레이어·폴더·DB 접근: [.claude/rules/architecture.md](.claude/rules/architecture.md)
- 응답 형식·에러·무한 스크롤·Swagger: [.claude/rules/api.md](.claude/rules/api.md)

## 검증할 때

사용자가 `npm run start:dev`를 켜 두므로 `npm run build`로 `dist/`를 덮어쓰지 않는다 (빌드가 `dist/`를 지워 개발 서버가 죽는다). 타입 검사는 `npx tsc --noEmit -p tsconfig.json`, 실행 확인은 별도 폴더로 빌드해 다른 포트(예: 3999)로 띄운다.
