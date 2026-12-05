---
paths:
  - "src/**/presentation/**"
  - "src/**/*.dto.ts"
  - "src/**/*.entity.ts"
  - "src/common/**"
  - "src/main.ts"
---

# API

## 응답 형식

모든 응답은 같은 틀이다. **컨트롤러는 data만 돌려준다.** 감싸기는 `ResponseEnvelopeInterceptor`가 한다 (직접 감싸지 말 것).

```jsonc
// 성공
{ "success": true, "timestamp": "2026-12-05T03:07:35.938Z", "data": { ... } }
// 돌려줄 게 없으면
{ "success": true, "timestamp": "...", "data": null }
// 실패
{ "success": false, "timestamp": "...", "error": { "code": "not_owner", "message": "그룹장만 할 수 있어요" } }
```

| 요청 | 상태 코드 | data |
|---|---|---|
| 조회 `GET` | 200 | 객체·배열·페이지 |
| 생성 `POST` | 201 | `{ id }` (`CreatedId`) |
| 동작 `POST` (승인, 나가기 등) | 200 — `@HttpCode(200)` | `null` |
| 수정 `PATCH`, 삭제 `DELETE` | 200 | `null` |

204는 쓰지 않는다 (본문이 없으면 틀을 못 지킨다).

## 에러

- `code`는 snake_case 영문. 기존 Supabase RPC가 `raise exception`하던 코드가 있으면 그대로 쓴다 (Flutter가 이미 알고 있다).
- `message`는 사용자에게 바로 보여줄 수 있는 한국어.
- 업무 에러는 기능별 도메인 에러(`GroupError(code)`)로 던지고, 그 기능의 `<name>-error.filter.ts`가 상태 코드·메시지를 정해 `sendError()`로 보낸다.
- 그 밖의 에러는 전역 `AllExceptionsFilter`가 처리한다:

| code | 언제 |
|---|---|
| `validation_failed` | DTO 검증 실패 (message에 항목별 사유) |
| `invalid_cursor` | 잘못된 cursor |
| `unauthorized`, `not_found` … | 그 밖의 `HttpException` (상태 이름 소문자) |
| `internal_error` | 예상 못 한 에러 (내부 메시지는 숨기고 로그만) |

- 상태 코드: 없음·권한 없어 안 보임 404, 권한은 있지만 금지 403, 상태 충돌(이미 처리됨 등) 409, 입력 문제 400.
- 남의 데이터는 "없는 것"처럼 404를 준다 (존재 여부를 흘리지 않는다). RLS가 하던 것과 같다.

## 목록과 무한 스크롤

계속 늘어나는 목록(그룹 목록, 검색, 글 목록, 앞으로의 댓글·알림 등)은 **커서 기반 무한 스크롤**로 만든다 (페이지 번호 방식 아님).

- 앱은 목록 끝에 닿으면 직전 응답의 `nextCursor`로 이어 받고, 받은 `items`를 **앞의 목록 뒤에 이어 붙인다** (앞의 데이터는 앱이 그대로 들고 있다).
- 서버는 상태를 들고 있지 않다. 어디까지 받았는지는 커서 안에만 있다. 같은 cursor로 다시 부르면 같은 위치부터 준다 (당겨서 새로고침은 cursor 없이 처음부터).

```jsonc
// GET /groups/mine?cursor=<이전 nextCursor>&limit=20
{ "items": [ ... ], "total": 57, "nextCursor": "eyJpZCI6MTJ9", "isLastPage": false }
```

- 쿼리는 `CursorQuery`(`cursor`, `limit`)를 쓰거나 상속한다. `limit`은 기본 20, 최대 50 (`clampLimit`).
- service: `decodeCursor(cursor, ['id'])` → repository에 `limit + 1`개 요청 → `toPage(rows, limit, (last) => ({ id: last.id }))`.
- 커서 안의 값은 정렬 키와 같게: `order by id desc` → `{ id }`, `order by member_count desc, id desc` → `{ memberCount, id }`. repository의 where도 그 키로 (`(member_count, id) < (...)`).
- `isLastPage`는 `toPage`가 붙인다 (`nextCursor === null`과 같다).
- 무한 스크롤 목록은 모두 `total`(커서와 상관없이 조건에 맞는 전체 개수)을 함께 준다. 같은 쿼리 안에서 `with <조건> as (...)` 로 거른 집합을 `count(*)`하고, 그 집합에 커서·limit을 걸어 `json_agg`로 담는다 (왕복 1번, 빈 묶음에도 total이 온다).
- 커서는 클라이언트가 해석하지 않는 문자열이다. 오프셋(`page`, `total`)은 쓰지 않는다 (밀림·중복이 생기고 목록이 커질수록 느리다).
- 개수가 정해진 작은 목록(카테고리, 배너, 그룹 멤버, 가입 신청 등)은 배열 그대로 둔다. 기간으로 거르는 목록(일정)은 `from`/`to`로 거른다.

## 요청 검증

- 바디·쿼리는 DTO class + class-validator. 전역 `ValidationPipe({ whitelist: true, transform: true })`라 DTO에 없는 필드는 버려진다.
- 생성 요청의 "한 번만 만들기"는 `common/idempotency.ts`의 `createOnce({ find, prepare, insert })`로 한다.
- 숫자 쿼리는 `@Type(() => Number) @IsInt()`, 경로 숫자는 `ParseIntPipe`, uuid는 `ParseUUIDPipe`/`@IsUUID()`.
- 생성 요청은 재시도해도 한 번만 만들어지게 `clientId`(uuid)를 받는다.

## 인증

- 로그인이 필요한 컨트롤러: `@Authenticated()` (토큰 검증 + Swagger 자물쇠), 사용자 id는 `@CurrentUserId() userId: string`.
- 원래 RLS가 `anon`에게도 열려 있던 것(공동일정)만 가드 없이 둔다.

## 경로

- 복수형 리소스, kebab-case: `/groups/:groupId/join-requests`.
- 내 것은 `mine` / `me`: `/groups/mine`, `/me/profile`.
- 고정 경로(`mine`, `search`, `categories`)는 같은 컨트롤러에서 `:id`보다 위에 선언한다.

## Swagger

CLI 플러그인(`nest-cli.json`)이 코드에서 문서를 만든다. 데코레이터를 손으로 달지 않는다.

- 응답 모델은 `*.entity.ts`의 **class**, 요청은 `*.dto.ts`의 class여야 스키마가 나온다 (interface는 안 나온다).
- 컨트롤러 메서드에 반환 타입을 적는다: `): Promise<GroupDetail> {`.
- 모든 엔드포인트에 JSDoc을 단다: 첫 줄은 요약, `@remarks`는 설명(누가 쓸 수 있는지, 동작), `@throws {상태} 코드: 사유`는 에러 응답이 된다. 401과 형식 오류 400은 `wrapInEnvelope`가 자동으로 붙인다.
- 메서드 JSDoc 바로 위에 `//` 주석을 두지 않는다 (플러그인이 그 주석을 읽어 요약·설명이 사라진다). 섹션 구분이 필요하면 클래스 JSDoc에 적는다.
- 응답·요청 필드에도 모두 `/** 설명 */`을 단다. 형식이 중요한 값(날짜, 커서, 코드)은 `@example`도. `string | null`은 nullable로 나온다.
- 제네릭은 못 읽어서 페이지는 목록마다 class를 만든다 (`GroupSummaryPage { items; nextCursor }`).
- 컨트롤러에 `@ApiTags('<리소스>')`.
- 성공 틀·실패 틀은 `common/swagger.ts`의 `wrapInEnvelope`가 문서 전체에 자동으로 씌운다.
