import { AuthGateway } from '../domain/auth.gateway';
import { WithdrawalRepository } from '../domain/withdrawal.repository';
import { AccountService, REJOIN_WAIT_MS } from './account.service';

const NOW = new Date('2026-12-05T00:00:00Z');
const input = { email: 'a@b.com', password: 'secret1', name: '김' };

function setup(withdrawnAt: Date | null) {
  const auth = { signUp: jest.fn().mockResolvedValue({ session: null }) };
  const withdrawals = {
    withdrewSince: (_: string, since: Date) =>
      Promise.resolve(withdrawnAt !== null && withdrawnAt > since),
  };
  const service = new AccountService(
    auth as unknown as AuthGateway,
    withdrawals as unknown as WithdrawalRepository,
  );
  return { auth, signUp: () => service.signUp(input, {}, NOW) };
}

describe('AccountService.signUp', () => {
  it('탈퇴한 적 없으면 가입한다', async () => {
    const { auth, signUp } = setup(null);
    await signUp();
    expect(auth.signUp).toHaveBeenCalled();
  });

  it('탈퇴 7일 안이면 rejoin_too_soon', async () => {
    const { auth, signUp } = setup(
      new Date(NOW.getTime() - REJOIN_WAIT_MS + 1000),
    );
    await expect(signUp()).rejects.toMatchObject({ code: 'rejoin_too_soon' });
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it('탈퇴 7일이 지나면 가입한다', async () => {
    const { auth, signUp } = setup(
      new Date(NOW.getTime() - REJOIN_WAIT_MS - 1000),
    );
    await signUp();
    expect(auth.signUp).toHaveBeenCalled();
  });
});

describe('AccountService.anonymizeWithdrawn', () => {
  it('재가입 제한이 끝난 시점(지금-7일) 이전 탈퇴만 익명화한다', async () => {
    const anonymizeWithdrawnBefore = jest.fn().mockResolvedValue(0);
    const service = new AccountService(
      {} as AuthGateway,
      { anonymizeWithdrawnBefore } as unknown as WithdrawalRepository,
    );
    await service.anonymizeWithdrawn(NOW);
    expect(anonymizeWithdrawnBefore).toHaveBeenCalledWith(
      new Date(NOW.getTime() - REJOIN_WAIT_MS),
    );
  });
});
