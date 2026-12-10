import { AuthError } from '../domain/auth-error';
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

describe('AccountService.signIn', () => {
  const login = { email: 'a@b.com', password: 'secret1' };
  function setupSignIn(error: AuthError | null, withdrawn: boolean) {
    const auth = {
      signIn: error
        ? jest.fn().mockRejectedValue(error)
        : jest.fn().mockResolvedValue({ accessToken: 't' }),
    };
    const withdrawals = { withdrewSince: () => Promise.resolve(withdrawn) };
    return new AccountService(
      auth as unknown as AuthGateway,
      withdrawals as unknown as WithdrawalRepository,
    ).signIn(login, {});
  }

  it('성공하면 세션을 준다', async () => {
    await expect(setupSignIn(null, false)).resolves.toEqual({
      accessToken: 't',
    });
  });

  it('없는 이메일인데 탈퇴 기록이 있으면 account_withdrawn', async () => {
    await expect(
      setupSignIn(new AuthError('invalid_credentials'), true),
    ).rejects.toMatchObject({ code: 'account_withdrawn' });
  });

  it('탈퇴 기록이 없으면 invalid_credentials 그대로', async () => {
    await expect(
      setupSignIn(new AuthError('invalid_credentials'), false),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('다른 에러는 그대로', async () => {
    await expect(
      setupSignIn(new AuthError('too_many_requests'), true),
    ).rejects.toMatchObject({ code: 'too_many_requests' });
  });
});

describe('REJOIN_WAIT_MINUTES', () => {
  afterEach(() => delete process.env.REJOIN_WAIT_MINUTES);

  it('주면 재가입 대기 기간을 그 분으로 바꾼다 (익명화는 그대로 7일)', async () => {
    process.env.REJOIN_WAIT_MINUTES = '1';
    const withdrewSince = jest.fn().mockResolvedValue(false);
    const anonymizeWithdrawnBefore = jest.fn().mockResolvedValue(0);
    const service = new AccountService(
      { signUp: jest.fn() } as unknown as AuthGateway,
      {
        withdrewSince,
        anonymizeWithdrawnBefore,
      } as unknown as WithdrawalRepository,
    );

    await service.signUp(input, {}, NOW);
    await service.anonymizeWithdrawn(NOW);

    expect(withdrewSince).toHaveBeenCalledWith(
      input.email,
      new Date(NOW.getTime() - 60_000),
    );
    expect(anonymizeWithdrawnBefore).toHaveBeenCalledWith(
      new Date(NOW.getTime() - REJOIN_WAIT_MS),
    );
  });
});
