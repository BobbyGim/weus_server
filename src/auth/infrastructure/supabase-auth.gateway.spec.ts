import { ConfigService } from '@nestjs/config';
import { AuthError } from '../domain/auth-error';
import { SupabaseAuthGateway } from './supabase-auth.gateway';

const config = (env: Record<string, string>) =>
  ({
    get: (k: string) => env[k],
    getOrThrow: (k: string) => env[k],
  }) as unknown as ConfigService;

// 응답 본문은 한 번만 읽을 수 있어서 호출마다 새로 만든다
const reply = (status: number, body?: unknown) =>
  jest.spyOn(global, 'fetch').mockImplementation(() =>
    Promise.resolve(
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
      }),
    ),
  );

const session = {
  access_token: 'at',
  refresh_token: 'rt',
  expires_in: 3600,
  expires_at: 1_800_000_000,
  user: { id: 'u1', email: 'a@b.c' },
};

describe('SupabaseAuthGateway', () => {
  const gateway = () =>
    new SupabaseAuthGateway(
      config({ SUPABASE_URL: 'https://x', SUPABASE_PUBLISHABLE_KEY: 'pk' }),
    );
  const code = (p: Promise<unknown>) =>
    p.then(
      () => 'ok',
      (e: AuthError) => e.code,
    );
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('세션을 앱 형식으로 바꾼다', async () => {
    reply(200, session);
    expect(await gateway().signIn({ email: 'a', password: 'b' }, {})).toEqual({
      accessToken: 'at',
      refreshToken: 'rt',
      expiresIn: 3600,
      expiresAt: new Date(1_800_000_000_000),
      user: { id: 'u1', email: 'a@b.c' },
    });
  });

  it('가입 응답에 세션이 없으면 이메일 인증이 필요한 것', async () => {
    reply(200, { id: 'u1' });
    expect(
      await gateway().signUp({ email: 'a', password: 'b', name: 'n' }, {}),
    ).toEqual({ session: null, emailConfirmationRequired: true });
  });

  it.each([
    [{ error_code: 'user_already_exists' }, 'email_exists'],
    [{ error_code: 'invalid_credentials' }, 'invalid_credentials'],
    [{ error: 'invalid_grant', error_description: 'x' }, 'auth_unavailable'],
  ])('에러 코드 %j → %s', async (body, expected) => {
    reply(400, body);
    expect(
      await code(gateway().signIn({ email: 'a', password: 'b' }, {})),
    ).toBe(expected);
  });

  it('refresh의 validation_failed는 다시 로그인', async () => {
    reply(400, { error_code: 'validation_failed' });
    expect(await code(gateway().refresh('x', {}))).toBe(
      'invalid_refresh_token',
    );
  });

  it('코드 없는 429는 too_many_requests', async () => {
    reply(429, {});
    expect(
      await code(gateway().signIn({ email: 'a', password: 'b' }, {})),
    ).toBe('too_many_requests');
  });

  it('연결 실패는 auth_unavailable', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNRESET'));
    expect(await code(gateway().refresh('x', {}))).toBe('auth_unavailable');
  });

  it('비밀 키가 있을 때만 사용자 IP를 넘긴다', async () => {
    const fetch = reply(200, session);
    await gateway().signIn({ email: 'a', password: 'b' }, { ip: '1.2.3.4' });
    expect(fetch.mock.calls[0][1]!.headers).not.toHaveProperty(
      'Sb-Forwarded-For',
    );

    const withSecret = new SupabaseAuthGateway(
      config({ SUPABASE_URL: 'https://x', SUPABASE_SECRET_KEY: 'sk' }),
    );
    await withSecret.signIn({ email: 'a', password: 'b' }, { ip: '1.2.3.4' });
    expect(fetch.mock.calls[1][1]!.headers).toMatchObject({
      apikey: 'sk',
      'Sb-Forwarded-For': '1.2.3.4',
    });
  });
});
