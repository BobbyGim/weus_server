import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { sendError } from '../../common/api-response';
import { DevotionError, DevotionErrorCode } from '../domain/devotion-error';

/** Swagger 예시도 이 표를 쓴다 */
export const DEVOTION_ERRORS: Record<DevotionErrorCode, [HttpStatus, string]> =
  {
    devotion_not_found: [HttpStatus.NOT_FOUND, '글을 찾을 수 없어요'],
    not_devotion_author: [
      HttpStatus.FORBIDDEN,
      '내가 쓴 글만 고치거나 지울 수 있어요',
    ],
  };

@Catch(DevotionError)
export class DevotionErrorFilter implements ExceptionFilter {
  catch(error: DevotionError, host: ArgumentsHost) {
    const [status, message] = DEVOTION_ERRORS[error.code];
    sendError(
      host.switchToHttp().getResponse<Response>(),
      status,
      error.code,
      message,
    );
  }
}
