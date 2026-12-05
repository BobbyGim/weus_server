/**
 * 클라이언트가 정한 clientId로 한 번만 만든다 (네트워크 재시도 안전).
 *
 *   find    — 같은 clientId로 이미 만든 것이 있으면 그 id
 *   prepare — 넣기 전 확인(권한 등). 돌려준 값은 insert가 받는다
 *   insert  — 넣고 id. 유니크 충돌이면 null
 *
 * 충돌(null)이면 처음부터 다시 한다: 같은 요청이 동시에 와서 다른 쪽이 먼저 넣었으면 find가 찾고,
 * 초대 코드처럼 insert마다 새로 정하는 값이 겹쳤으면 다시 넣으면 풀린다.
 */
export async function createOnce<C = void>(
  steps: {
    find: () => Promise<number | null>;
    prepare?: () => Promise<C>;
    insert: (ctx: C) => Promise<number | null>;
  },
  attempts = 5,
): Promise<number> {
  for (let i = 0; i < attempts; i++) {
    const existing = await steps.find();
    if (existing !== null) return existing;

    const ctx = (await steps.prepare?.()) as C;
    const id = await steps.insert(ctx);
    if (id !== null) return id;
  }
  throw new Error('createOnce: unique conflict kept repeating');
}
