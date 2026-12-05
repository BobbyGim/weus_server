import {
  decodeCursor,
  encodeCursor,
  InvalidCursorError,
  toPage,
} from './pagination';

describe('pagination', () => {
  it('limit보다 1개 더 오면 다음 커서를 만든다', () => {
    const page = toPage([{ id: 3 }, { id: 2 }, { id: 1 }], 2, (r) => ({
      id: r.id,
    }));
    expect(page.items).toEqual([{ id: 3 }, { id: 2 }]);
    expect(page.isLastPage).toBe(false);
    expect(decodeCursor(page.nextCursor!, ['id'])).toEqual({ id: 2 });
  });

  it('딱 limit개면 마지막 페이지 (빈 페이지를 한 번 더 부르지 않게)', () => {
    const page = toPage([{ id: 2 }, { id: 1 }], 2, (r) => r);
    expect(page.nextCursor).toBeNull();
    expect(page.isLastPage).toBe(true);
  });

  it('커서가 없으면 첫 페이지', () => {
    expect(decodeCursor(undefined, ['id'])).toBeUndefined();
  });

  it.each([
    'not-base64-json',
    encodeCursor({ id: 'x' }),
    encodeCursor({ other: 1 }),
    encodeCursor({ id: 1.5 }),
    encodeCursor(null),
  ])('잘못된 커서는 invalid_cursor: %s', (cursor) => {
    expect(() => decodeCursor(cursor, ['id'])).toThrow(InvalidCursorError);
  });
});
