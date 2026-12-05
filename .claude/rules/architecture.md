---
paths:
  - "src/**/*.ts"
  - "prisma/**"
---

# Architecture

기능(모듈)별 폴더 안에 4레이어 클린 아키텍처.

```
presentation  ──▶  application  ──▶  domain  ◀──  infrastructure
(컨트롤러, DTO)     (업무 규칙)        (엔티티,       (Prisma 구현체)
                                     repository 인터페이스)
```

- **domain**: 엔티티(`*.entity.ts`), repository 인터페이스(abstract class), 도메인 에러. 다른 레이어·Nest·Prisma를 import하지 않는다.
- **application**: 권한 확인과 업무 규칙. repository 인터페이스만 안다 (Prisma 모름).
- **infrastructure**: repository 구현체. Prisma는 여기서만 쓴다.
- **presentation**: 컨트롤러, 요청 DTO(`*.dto.ts`), 도메인 에러 → HTTP 필터.

## Folder Structure

```
src/
├── main.ts               # Swagger, 포트(4000)
├── app.module.ts         # 전역 ValidationPipe·응답 인터셉터·예외 필터
├── common/               # 응답 틀(api-response), 무한 스크롤(pagination), Swagger 후처리
├── auth/                 # 로그인 모듈(domain·infrastructure·presentation) + SupabaseAuthGuard, @Authenticated(), @CurrentUserId()
├── prisma/               # PrismaService (전역 모듈)
├── generated/prisma/     # prisma generate 결과 (git 제외, 수정 금지)
└── <feature>/
    ├── <feature>.module.ts
    ├── domain/           # <name>.entity.ts, <name>.repository.ts, <name>-error.ts
    ├── application/      # <name>.service.ts
    ├── infrastructure/   # prisma-<name>.repository.ts
    └── presentation/     # <name>s.controller.ts, <name>.dto.ts, <name>-error.filter.ts
```

## Where Does It Go?

| 이런 코드는 | 여기에 |
|---|---|
| 응답·요청에 나가는 모양 | `domain/<name>.entity.ts`의 **class** (Swagger가 읽는다) |
| 레포지토리에만 넘기는 입력 모양 | `domain/<name>.entity.ts`의 interface |
| "멤버만", "그룹장만", "본인만" 같은 확인 | `application/` service |
| SQL, Prisma 호출, 트리거 에러 변환 | `infrastructure/` |
| 쿼리·바디 검증 | `presentation/<name>.dto.ts` (class-validator) |
| 기능 상관없이 쓰는 것 | `common/` (응답 틀, 무한 스크롤, 캐시, createOnce, Swagger) |
| 기능 안에서 여러 서비스가 쓰는 권한 확인 | `<feature>/application/permissions.ts` (`requireMember`, `isAuthorOrOwner`) |
| 기능 안에서 여러 레포지토리가 쓰는 SQL 조각 | `<feature>/infrastructure/sql.ts` (`isActiveMember`) |
| Prisma 에러 판별 (유니크·외래 키) | `prisma/prisma-errors.ts` |

- 외부 서비스(Supabase Auth 등)는 repository 대신 `<name>.gateway.ts` abstract class로 두고 infrastructure에서 구현한다 (`auth/domain/auth.gateway.ts`).
- 로직이 없는 단순 조회(배너, 프로필 등)는 service 없이 컨트롤러가 repository 인터페이스를 바로 쓴다. 규칙이 생기면 그때 service를 만든다.
- 여러 기능이 같이 쓰는 확인(예: 그룹 멤버인지)은 그 기능의 repository를 주입받아 쓴다 (`PostService`가 `GroupRepository`를 쓰는 식).

## DI

repository 인터페이스는 abstract class로 만들고, 모듈에서 구현체를 꽂는다.

```ts
providers: [{ provide: GroupRepository, useClass: PrismaGroupRepository }]
```

## DB 접근 (infrastructure)

- 단순 CRUD는 Prisma 모델 API, 조인·집계·커서·`for update`는 `$queryRaw` 태그드 템플릿 (값은 항상 `${}`로, 문자열 이어붙이기 금지).
- `bigint` 컬럼은 `Number()`로 바꿔서 내보낸다 (JSON이 BigInt를 못 담는다).
- `date` 컬럼은 `YYYY-MM-DD` 문자열로 내보낸다 (`::text` 또는 `toISOString().slice(0, 10)`).
- 행을 잠가야 하는 흐름(승인·나가기 등)은 `repo.transaction(async (repo) => ...)` 안에서 한다.
- `author_id`, `created_by`, `user_id`의 DB 기본값은 `auth.uid()`인데 Prisma 연결에서는 null이다. **항상 직접 넣는다.**
- 같은 요청 재시도는 `client_id` 유니크로 막는다: 레포지토리 insert는 유니크 충돌이면 null을 주고, 서비스는 `createOnce`로 감싼다.
- **자주 여는 조회는 DB 한 번 왕복으로**: 멤버 확인을 따로 하지 말고 `isActiveMember` 조각을 같은 쿼리에 넣어 `{ isMember, 데이터 }`를 함께 받는다 (그룹 홈·글 목록·그룹 상세·글 상세가 이 방식). 여러 행 + 부가 정보는 `json_agg`/`json_build_object`로 한 줄에 담는다. 쓰기·드문 조회는 읽기 쉬운 쪽을 택한다.
- 새 테이블은 `auth.users` 대신 `profiles.id`를 참조하게 만든다 (나중에 로그인 시스템을 바꿀 때 덜 묶이게).

## 캐시

- `common/memory-cache.ts`의 `MemoryCache.wrap(key, ttl, load)`를 infrastructure 레포지토리에서 쓴다. 캐시 인스턴스는 파일 맨 위 `const cache = new MemoryCache()` (트랜잭션마다 레포지토리를 새로 만들어도 공유되게).
- **모든 사용자에게 같고 관리자만 바꾸는 데이터만** 캐시한다: 카테고리(5분), 배너(5분), 앱 공동일정(1분). 사용자별 데이터(프로필, 내 그룹, 글, 멤버십·권한 확인)는 캐시하지 않는다 — 서버가 여러 대면 수정 직후 다른 서버가 예전 값을 주고, 키가 사용자 수만큼 쌓인다(`MemoryCache`는 만료 항목을 치우지 않는다).
- 시간에 따라 달라지는 조건(배너 노출 기간 등)은 캐시하지 말고, 넓게 캐시한 뒤 요청마다 거른다.
- 캐시한 API는 Swagger `@remarks`에 "최대 N분 늦게 반영"을 적는다.
- 같은 API에 HTTP 캐시 헤더도 붙인다: `@CacheFor(초, 'private' | 'public')` (`common/cache-control.ts`). 로그인이 필요하면 private, 누구에게나 같으면 public. 성공 응답에만 붙는다.
  지금: 카테고리 `private, max-age=300`, 배너 `private, max-age=60`(노출 종료가 늦게 반영되지 않게 짧게), 공동일정 `public, max-age=60`.
- 앱(Flutter) 쪽: 이 세 가지는 Riverpod `keepAlive` provider로 앱 메모리에 들고 있는다 (지금도 카테고리·공동일정은 그렇다). HTTP 헤더를 따르게 하려면 dio에 캐시 인터셉터를 붙인다.
- 서버 메모리 캐시라 서버가 여러 대면 각자 따로 갖는다. 즉시 반영이 필요해지면 Redis로 옮긴다.

## 테스트

- 새 분기·커서·권한 로직은 작은 단위 테스트를 남긴다 (`*.spec.ts`, 소스 옆).
- RPC를 옮길 때는 기존 RPC와 결과를 비교한다: 같은 트랜잭션에서 `set local role authenticated` + `set_config('request.jwt.claims', ...)`로 RPC를 부르고, Nest 결과와 비교한 뒤 롤백.
