import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { sendError } from '../../common/api-response';
import { BannerError, BannerErrorCode } from '../domain/banner-error';

/** Swagger 예시도 이 표를 쓴다 */
export const BANNER_ERRORS: Record<BannerErrorCode, [HttpStatus, string]> = {
  banner_not_found: [HttpStatus.NOT_FOUND, '배너를 찾을 수 없어요'],
  banner_invalid_period: [
    HttpStatus.BAD_REQUEST,
    '노출 종료가 시작보다 뒤여야 해요',
  ],
};

@Catch(BannerError)
export class BannerErrorFilter implements ExceptionFilter {
  catch(error: BannerError, host: ArgumentsHost) {
    const [status, message] = BANNER_ERRORS[error.code];
    sendError(
      host.switchToHttp().getResponse<Response>(),
      status,
      error.code,
      message,
    );
  }
}
