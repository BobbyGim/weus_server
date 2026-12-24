import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { map } from 'rxjs';
import { InvalidCursorError } from './pagination';

/** 기능과 상관없이 나가는 에러 문구 */
export const COMMON_ERRORS = {
  unauthorized: '다시 로그인해 주세요',
  not_admin: '관리자만 할 수 있어요',
  invalid_cursor: '목록을 처음부터 다시 불러와 주세요',
  internal_error: '잠시 후 다시 시도해 주세요',
};

/**
 * 모든 응답은 같은 틀이다.
 *   성공: { success: true,  timestamp, data }         — 돌려줄 게 없으면 data: null
 *   실패: { success: false, timestamp, error: { code, message } }
 */
export interface ApiSuccess<T> {
  success: true;
  timestamp: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  timestamp: string;
  error: { code: string; message: string };
}

/** 기능별 예외 필터도 이걸로 응답한다 */
export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  const body: ApiFailure = {
    success: false,
    timestamp: new Date().toISOString(),
    error: { code, message },
  };
  res.status(status).json(body);
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((data: unknown): ApiSuccess<unknown> => ({
        success: true,
        timestamp: new Date().toISOString(),
        data: data ?? null,
      })),
    );
  }
}

/**
 * 기능별 필터가 잡지 않은 에러 전부.
 * code: 던질 때 정한 code / validation_failed / invalid_cursor / HTTP 상태 이름(unauthorized, not_found …) / internal_error
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (error instanceof InvalidCursorError) {
      return sendError(
        res,
        HttpStatus.BAD_REQUEST,
        'invalid_cursor',
        COMMON_ERRORS.invalid_cursor,
      );
    }

    if (error instanceof HttpException) {
      const status = error.getStatus();
      const body = error.getResponse();
      // ValidationPipe는 message에 필드별 오류 배열을 담는다
      const { code, message: detail } = body as {
        code?: unknown;
        message?: unknown;
      };

      // 컨트롤러가 new ConflictException({ code, message })처럼 코드를 정해 던진 경우
      if (typeof code === 'string' && typeof detail === 'string') {
        return sendError(res, status, code, detail);
      }

      const messages = Array.isArray(detail) ? (detail as string[]) : null;
      return sendError(
        res,
        status,
        messages ? 'validation_failed' : httpCode(status),
        messages ? messages.join(', ') : error.message,
      );
    }

    this.logger.error(error);
    sendError(
      res,
      HttpStatus.INTERNAL_SERVER_ERROR,
      'internal_error',
      COMMON_ERRORS.internal_error,
    );
  }
}

/** 404 → not_found */
const httpCode = (status: number) =>
  (HttpStatus[status] as string | undefined)?.toLowerCase() ?? 'http_error';
