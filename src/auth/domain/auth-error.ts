/** 앱에 주는 로그인 관련 에러 코드 (Supabase Auth 코드를 묶어서 정리) */
export type AuthErrorCode =
  | 'email_exists'
  | 'invalid_credentials'
  | 'weak_password'
  | 'invalid_email'
  | 'email_not_confirmed'
  | 'invalid_refresh_token'
  | 'too_many_requests'
  | 'signup_disabled'
  | 'user_banned'
  | 'rejoin_too_soon'
  | 'account_withdrawn'
  | 'auth_unavailable';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code);
  }
}
