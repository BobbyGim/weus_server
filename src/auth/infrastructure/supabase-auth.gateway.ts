import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthSession,
  ClientContext,
  SignUpResult,
} from '../domain/auth.entity';
import { AuthError, AuthErrorCode } from '../domain/auth-error';
import { AuthGateway } from '../domain/auth.gateway';

/** Supabase Auth 응답의 세션 모양 */
interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number;
  user: { id: string; email: string };
}

/** Supabase Auth error_code → 앱에 주는 코드 */
const ERROR_CODES: Record<string, AuthErrorCode> = {
  email_exists: 'email_exists',
  user_already_exists: 'email_exists',
  invalid_credentials: 'invalid_credentials',
  weak_password: 'weak_password',
  email_address_invalid: 'invalid_email',
  email_not_confirmed: 'email_not_confirmed',
  refresh_token_not_found: 'invalid_refresh_token',
  refresh_token_already_used: 'invalid_refresh_token',
  session_not_found: 'invalid_refresh_token',
  session_expired: 'invalid_refresh_token',
  bad_jwt: 'invalid_refresh_token',
  over_request_rate_limit: 'too_many_requests',
  signup_disabled: 'signup_disabled',
  email_provider_disabled: 'signup_disabled',
  user_banned: 'user_banned',
};

/**
 * Supabase Auth REST API를 부른다 (supabase-js 없이 fetch).
 * SUPABASE_SECRET_KEY가 있으면 그 키로 부르고 사용자 IP를 Sb-Forwarded-For로 넘긴다.
 * 없으면 공개 키로 부르고, 모든 사용자가 서버 IP 하나의 횟수 제한을 나눠 쓴다.
 */
@Injectable()
export class SupabaseAuthGateway extends AuthGateway {
  private readonly logger = new Logger(SupabaseAuthGateway.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly forwardIp: boolean;

  constructor(config: ConfigService) {
    super();
    this.baseUrl = `${config.getOrThrow<string>('SUPABASE_URL')}/auth/v1`;
    const secret = config.get<string>('SUPABASE_SECRET_KEY');
    this.apiKey =
      secret || config.getOrThrow<string>('SUPABASE_PUBLISHABLE_KEY');
    this.forwardIp = Boolean(secret);
    if (!secret) {
      this.logger.warn(
        'SUPABASE_SECRET_KEY가 없어 Auth 횟수 제한을 서버 IP 하나로 나눠 쓴다 (가입 5분 30회, 로그인·갱신 5분 150회)',
      );
    }
  }

  async signUp(
    input: { email: string; password: string; name: string },
    client: ClientContext,
  ): Promise<SignUpResult> {
    const body = await this.call<SupabaseSession | { id: string }>(
      '/signup',
      {
        email: input.email,
        password: input.password,
        // handle_new_user 트리거가 raw_user_meta_data.name으로 프로필을 만든다
        data: { name: input.name },
      },
      client,
    );
    // 이메일 인증이 켜져 있으면 세션 없이 사용자만 온다
    return 'access_token' in body
      ? { session: toSession(body), emailConfirmationRequired: false }
      : { session: null, emailConfirmationRequired: true };
  }

  async signIn(
    input: { email: string; password: string },
    client: ClientContext,
  ): Promise<AuthSession> {
    return toSession(
      await this.call<SupabaseSession>(
        '/token?grant_type=password',
        input,
        client,
      ),
    );
  }

  async refresh(
    refreshToken: string,
    client: ClientContext,
  ): Promise<AuthSession> {
    return toSession(
      await this.call<SupabaseSession>(
        '/token?grant_type=refresh_token',
        { refresh_token: refreshToken },
        client,
        {},
        // 형식이 틀린 refreshToken도 Supabase는 validation_failed로 준다 → 다시 로그인
        { validation_failed: 'invalid_refresh_token' },
      ),
    );
  }

  async signOut(accessToken: string, client: ClientContext): Promise<void> {
    await this.call<void>('/logout?scope=local', undefined, client, {
      Authorization: `Bearer ${accessToken}`,
    });
  }

  private async call<T>(
    path: string,
    body: unknown,
    client: ClientContext,
    headers: Record<string, string> = {},
    codes: Record<string, AuthErrorCode> = {},
  ): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          apikey: this.apiKey,
          'Content-Type': 'application/json',
          ...(this.forwardIp && client.ip
            ? { 'Sb-Forwarded-For': client.ip }
            : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      this.logger.error(`Supabase Auth 연결 실패: ${String(e)}`);
      throw new AuthError('auth_unavailable');
    }

    if (res.status === 204) return undefined as T;
    const json: unknown = await res.json().catch(() => ({}));
    if (res.ok) return json as T;

    // 새 형식 { error_code, msg }, 예전 형식 { error, error_description }
    const err = json as {
      error_code?: string;
      error?: string;
      msg?: string;
      error_description?: string;
    };
    const supabaseCode = err.error_code ?? err.error ?? '';
    const code =
      codes[supabaseCode] ??
      ERROR_CODES[supabaseCode] ??
      (res.status === 429 ? 'too_many_requests' : undefined);
    if (code) throw new AuthError(code);

    this.logger.error(
      `Supabase Auth ${path} ${res.status} ${supabaseCode}: ${err.msg ?? err.error_description ?? ''}`,
    );
    throw new AuthError('auth_unavailable');
  }
}

const toSession = (s: SupabaseSession): AuthSession => ({
  accessToken: s.access_token,
  refreshToken: s.refresh_token,
  expiresIn: s.expires_in,
  expiresAt: new Date(s.expires_at * 1000),
  user: { id: s.user.id, email: s.user.email },
});
