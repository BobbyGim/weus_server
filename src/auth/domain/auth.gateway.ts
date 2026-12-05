import { AuthSession, ClientContext, SignUpResult } from './auth.entity';

/**
 * 로그인 시스템(지금은 Supabase Auth). 비밀번호 검사·토큰 발급은 이쪽이 하고 Nest는 저장하지 않는다.
 * 실패는 AuthError로 던진다.
 */
export abstract class AuthGateway {
  /** 가입하면 DB 트리거(handle_new_user)가 name으로 프로필을 만든다 */
  abstract signUp(
    input: { email: string; password: string; name: string },
    client: ClientContext,
  ): Promise<SignUpResult>;
  abstract signIn(
    input: { email: string; password: string },
    client: ClientContext,
  ): Promise<AuthSession>;
  abstract refresh(
    refreshToken: string,
    client: ClientContext,
  ): Promise<AuthSession>;
  /** 이 기기의 세션만 끝낸다 (refreshToken 무효화) */
  abstract signOut(accessToken: string, client: ClientContext): Promise<void>;
}
