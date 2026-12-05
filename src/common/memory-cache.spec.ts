import { MemoryCache } from './memory-cache';

describe('MemoryCache', () => {
  let now = 0;
  const cache = () => new MemoryCache(() => now);
  beforeEach(() => (now = 0));

  it('TTL 안에서는 다시 읽지 않는다', async () => {
    const c = cache();
    const load = jest.fn().mockResolvedValue('a');
    await c.wrap('k', 1000, load);
    now = 999;
    expect(await c.wrap('k', 1000, load)).toBe('a');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('TTL이 지나면 다시 읽는다', async () => {
    const c = cache();
    const load = jest.fn().mockResolvedValueOnce('a').mockResolvedValue('b');
    await c.wrap('k', 1000, load);
    now = 1000;
    expect(await c.wrap('k', 1000, load)).toBe('b');
  });

  it('동시에 요청해도 한 번만 읽는다', async () => {
    const c = cache();
    const load = jest.fn().mockResolvedValue('a');
    await Promise.all([c.wrap('k', 1000, load), c.wrap('k', 1000, load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('실패는 저장하지 않는다', async () => {
    const c = cache();
    const load = jest
      .fn()
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValue('a');
    await expect(c.wrap('k', 1000, load)).rejects.toThrow('db down');
    expect(await c.wrap('k', 1000, load)).toBe('a');
  });

  it('delete하면 TTL 안이어도 다시 읽는다', async () => {
    const c = cache();
    const load = jest.fn().mockResolvedValueOnce('a').mockResolvedValue('b');
    await c.wrap('k', 1000, load);
    c.delete('k');
    expect(await c.wrap('k', 1000, load)).toBe('b');
  });

  it('키마다 따로 저장한다', async () => {
    const c = cache();
    expect(await c.wrap('a', 1000, () => Promise.resolve(1))).toBe(1);
    expect(await c.wrap('b', 1000, () => Promise.resolve(2))).toBe(2);
  });
});
