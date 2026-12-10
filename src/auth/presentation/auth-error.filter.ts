import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { sendError } from '../../common/api-response';
import { AuthError, AuthErrorCode } from '../domain/auth-error';

/** 메시지는 Flutter 앱의 기존 로그인 문구와 같다. Swagger 예시도 이 표를 쓴다 */
export const AUTH_ERRORS: Record<AuthErrorCode, [HttpStatus, string]> = {
  email_exists: [HttpStatus.CONFLICT, '이미 가입된 이메일이에요'],
  invalid_credentials: [
    HttpStatus.UNAUTHORIZED,
    '이메일 또는 비밀번호가 맞지 않아요',
  ],
  weak_password: [HttpStatus.BAD_REQUEST, '비밀번호는 6자 이상이어야 해요'],
  invalid_email: [HttpStatus.BAD_REQUEST, '이메일 형식이 맞지 않아요'],
  email_not_confirmed: [HttpStatus.FORBIDDEN, '이메일 인증을 먼저 해 주세요'],
  invalid_refresh_token: [HttpStatus.UNAUTHORIZED, '다시 로그인해 주세요'],
  too_many_requests: [
    HttpStatus.TOO_MANY_REQUESTS,
    '잠시 후 다시 시도해 주세요',
  ],
  signup_disabled: [HttpStatus.FORBIDDEN, '지금은 가입할 수 없어요'],
  user_banned: [HttpStatus.FORBIDDEN, '이용이 정지된 계정이에요'],
  rejoin_too_soon: [
    HttpStatus.FORBIDDEN,
    '탈퇴한 이메일은 7일이 지나야 다시 가입할 수 있어요',
  ],
  account_withdrawn: [HttpStatus.FORBIDDEN, '탈퇴한 회원입니다'],
  auth_unavailable: [HttpStatus.BAD_GATEWAY, '잠시 후 다시 시도해 주세요'],
};

@Catch(AuthError)
export class AuthErrorFilter implements ExceptionFilter {
  catch(error: AuthError, host: ArgumentsHost) {
    const [status, message] = AUTH_ERRORS[error.code];
    sendError(
      host.switchToHttp().getResponse<Response>(),
      status,
      error.code,
      message,
    );
  }
}
