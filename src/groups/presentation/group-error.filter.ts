import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { GroupError, GroupErrorCode } from '../domain/group-error';

const responses: Record<GroupErrorCode, [HttpStatus, string]> = {
  group_not_found: [HttpStatus.NOT_FOUND, '초대 코드에 맞는 그룹이 없어요'],
  not_group_member: [HttpStatus.NOT_FOUND, '그룹을 찾을 수 없어요'],
  request_not_found: [HttpStatus.NOT_FOUND, '신청을 찾을 수 없어요'],
  not_owner: [HttpStatus.FORBIDDEN, '그룹장만 할 수 있어요'],
  already_member: [HttpStatus.CONFLICT, '이미 참여한 그룹이에요'],
  owner_has_members: [
    HttpStatus.CONFLICT,
    '다른 멤버가 있으면 그룹장은 나갈 수 없어요',
  ],
  request_already_decided: [HttpStatus.CONFLICT, '이미 처리된 신청이에요'],
  cannot_remove_self: [HttpStatus.BAD_REQUEST, '자기 자신은 내보낼 수 없어요'],
  invalid_category: [HttpStatus.BAD_REQUEST, '없는 카테고리예요'],
  duplicate_category: [
    HttpStatus.BAD_REQUEST,
    '같은 카테고리를 두 번 고를 수 없어요',
  ],
};

/** 응답: { code, message } — code는 기존 RPC 에러 코드 그대로 */
@Catch(GroupError)
export class GroupErrorFilter implements ExceptionFilter {
  catch(error: GroupError, host: ArgumentsHost) {
    const [status, message] = responses[error.code];
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ code: error.code, message });
  }
}
