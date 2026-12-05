import { createOnce } from './idempotency';

describe('createOnce', () => {
  it('이미 있으면 넣지 않고 그 id', async () => {
    const insert = jest.fn();
    expect(await createOnce({ find: () => Promise.resolve(7), insert })).toBe(
      7,
    );
    expect(insert).not.toHaveBeenCalled();
  });

  it('없으면 prepare 결과를 insert에 넘겨 넣는다', async () => {
    const insert = jest.fn().mockResolvedValue(3);
    const id = await createOnce({
      find: () => Promise.resolve(null),
      prepare: () => Promise.resolve('group-1'),
      insert,
    });
    expect(id).toBe(3);
    expect(insert).toHaveBeenCalledWith('group-1');
  });

  it('동시 요청에 졌으면(충돌) 다시 찾아서 그 id', async () => {
    const find = jest.fn().mockResolvedValueOnce(null).mockResolvedValue(9);
    expect(
      await createOnce({ find, insert: () => Promise.resolve(null) }),
    ).toBe(9);
  });

  it('prepare가 거절하면 넣지 않는다', async () => {
    const insert = jest.fn();
    await expect(
      createOnce({
        find: () => Promise.resolve(null),
        prepare: () => Promise.reject(new Error('not_group_member')),
        insert,
      }),
    ).rejects.toThrow('not_group_member');
    expect(insert).not.toHaveBeenCalled();
  });

  it('충돌이 계속되면 멈춘다', async () => {
    await expect(
      createOnce(
        {
          find: () => Promise.resolve(null),
          insert: () => Promise.resolve(null),
        },
        3,
      ),
    ).rejects.toThrow('kept repeating');
  });
});
