/**
 * 서버 메모리에 두는 TTL 캐시. 모든 사용자에게 같고 거의 안 바뀌는 조회에만 쓴다.
 * - 같은 키를 동시에 요청하면 DB는 한 번만 읽는다 (Promise를 저장)
 * - 실패한 조회는 저장하지 않는다
 *
 * shortcut: 서버가 여러 대면 각자 따로 캐시한다 (TTL 동안 서로 다른 값을 줄 수 있다).
 * 바뀌자마자 모든 서버에 반영돼야 하면 Redis 같은 공용 캐시로 옮긴다.
 */
export class MemoryCache {
  private readonly entries = new Map<
    string,
    { expiresAt: number; value: Promise<unknown> }
  >();

  constructor(private readonly now: () => number = Date.now) {}

  wrap<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) return hit.value as Promise<T>;

    const value = load();
    const entry = { expiresAt: this.now() + ttlMs, value };
    this.entries.set(key, entry);
    value.catch(() => {
      // 그사이 다른 값으로 바뀌었으면 건드리지 않는다
      if (this.entries.get(key) === entry) this.entries.delete(key);
    });
    return value;
  }

  /** 값이 바뀌었을 때 지운다. 다음 wrap은 새로 읽는다 */
  delete(key: string): void {
    this.entries.delete(key);
  }
}

export const MINUTE = 60_000;
