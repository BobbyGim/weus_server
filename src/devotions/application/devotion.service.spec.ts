import { DevotionDetail } from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';
import { DevotionService } from './devotion.service';

function setup(found: Partial<DevotionDetail> | null) {
  const update = jest.fn().mockResolvedValue(undefined);
  const service = new DevotionService({
    findVisible: () => Promise.resolve(found),
    update,
  } as unknown as DevotionRepository);
  return { update, run: () => service.update(1, 'me', { passage: 'x' }) };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: { code: string }) => e.code,
  );

describe('DevotionService.update', () => {
  it('내 글이면 고친다', async () => {
    const { run, update } = setup({ isMine: true });
    expect(await code(run())).toBe('ok');
    expect(update).toHaveBeenCalledWith(1, { passage: 'x' });
  });

  it('볼 수 있는 남의 글이면 403', async () => {
    const { run, update } = setup({ isMine: false });
    expect(await code(run())).toBe('not_devotion_author');
    expect(update).not.toHaveBeenCalled();
  });

  it('볼 수 없거나 없으면 404', async () => {
    const { run, update } = setup(null);
    expect(await code(run())).toBe('devotion_not_found');
    expect(update).not.toHaveBeenCalled();
  });
});
