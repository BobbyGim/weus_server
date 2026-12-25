import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { sendError } from '../../common/api-response';
import { PbsWeekError, PbsWeekErrorCode } from '../domain/pbs-week-error';

/** Swagger 예시도 이 표를 쓴다 */
export const PBS_WEEK_ERRORS: Record<PbsWeekErrorCode, [HttpStatus, string]> = {
  pbs_week_not_found: [HttpStatus.NOT_FOUND, 'PBS 본문을 찾을 수 없어요'],
  pbs_period_overlap: [HttpStatus.CONFLICT, '다른 PBS 본문과 기간이 겹쳐요'],
  pbs_invalid_passage: [HttpStatus.BAD_REQUEST, '성경에 없는 구절이에요'],
  pbs_invalid_range: [HttpStatus.BAD_REQUEST, '끝이 시작보다 앞일 수 없어요'],
};

@Catch(PbsWeekError)
export class PbsWeekErrorFilter implements ExceptionFilter {
  catch(error: PbsWeekError, host: ArgumentsHost) {
    const [status, message] = PBS_WEEK_ERRORS[error.code];
    sendError(
      host.switchToHttp().getResponse<Response>(),
      status,
      error.code,
      message,
    );
  }
}
