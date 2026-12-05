/**
 * 무한 스크롤용 커서 페이지네이션.
 * 응답: { items, nextCursor, isLastPage } — nextCursor를 다음 요청의 cursor로 그대로 보내고, isLastPage면 끝.
 * 커서는 클라이언트가 해석하지 않는 문자열(base64url JSON)이다.
 */

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  /** 더 불러올 것이 없으면 true (nextCursor가 null인 것과 같다) */
  isLastPage: boolean;
}

/** 잘못된 cursor 값. 전역 필터가 400 invalid_cursor로 바꾼다 */
export class InvalidCursorError extends Error {
  constructor() {
    super('invalid_cursor');
  }
}

/** 기본 20, 1~50 */
export const clampLimit = (limit?: number) =>
  Math.min(Math.max(limit ?? 20, 1), 50);

/**
 * 레포지토리는 limit + 1개를 읽어 넘긴다.
 * 남는 1개가 있으면 다음 페이지가 있다는 뜻이고, 마지막 item으로 커서를 만든다.
 */
export function toPage<T, C>(
  rows: T[],
  limit: number,
  cursorOf: (last: T) => C,
): CursorPage<T> {
  const items = rows.slice(0, limit);
  const hasNext = rows.length > limit;
  return {
    items,
    nextCursor: hasNext
      ? encodeCursor(cursorOf(items[items.length - 1]))
      : null,
    isLastPage: !hasNext,
  };
}

export function encodeCursor(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** keys의 값이 모두 정수인 커서만 받는다. 없으면 undefined (첫 페이지) */
export function decodeCursor<K extends string>(
  cursor: string | undefined,
  keys: readonly K[],
): Record<K, number> | undefined {
  if (cursor === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString(),
    );
    if (
      typeof value === 'object' &&
      value !== null &&
      keys.every((k) => Number.isSafeInteger((value as Record<K, unknown>)[k]))
    ) {
      return value as Record<K, number>;
    }
  } catch {
    // 아래에서 처리
  }
  throw new InvalidCursorError();
}
