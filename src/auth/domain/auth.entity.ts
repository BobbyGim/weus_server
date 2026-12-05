/** 로그인한 사용자 */
export class AuthUser {
  /** 사용자 id (Supabase auth uid). 다른 API의 userId와 같다 */
  id: string;
  /** 로그인 이메일 */
  email: string;
}

/** 로그인 세션. 앱은 accessToken·refreshToken을 안전한 저장소에 보관한다 */
export class AuthSession {
  /** API 호출에 쓰는 토큰. Authorization: Bearer <accessToken> */
  accessToken: string;
  /** accessToken이 만료되면 POST /auth/refresh에 보내 새 세션을 받는다 (한 번 쓰면 바뀐다) */
  refreshToken: string;
  /**
   * accessToken 유효 시간 (초)
   * @example 3600
   */
  expiresIn: number;
  /** accessToken 만료 시각 */
  expiresAt: Date;
  /** 로그인한 사용자 */
  user: AuthUser;
}

/** 회원가입 결과 */
export class SignUpResult {
  /** 바로 로그인된 세션. 이메일 인증이 켜져 있으면 null (인증 메일을 확인한 뒤 로그인) */
  session: AuthSession | null;
  /** 이메일 인증이 필요한지 (지금 프로젝트 설정은 false) */
  emailConfirmationRequired: boolean;
}

/** Auth 서버 호출에 붙이는 요청 정보 */
export interface ClientContext {
  /** 사용자의 IP. 횟수 제한을 사용자별로 걸 때 쓴다 */
  ip?: string;
}
