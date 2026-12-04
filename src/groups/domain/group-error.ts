import { JoinRequestStatus } from './group';

/** 기존 RPC가 `raise exception '<코드>'`로 던지던 코드 그대로 */
export type GroupErrorCode =
  | 'group_not_found'
  | 'already_member'
  | 'owner_has_members'
  | 'request_already_decided'
  | 'request_not_found'
  | 'not_owner'
  | 'cannot_remove_self'
  | 'invalid_category'
  | 'duplicate_category'
  | 'not_group_member';

export class GroupError extends Error {
  constructor(readonly code: GroupErrorCode) {
    super(code);
  }
}

/**
 * 대기 중 신청을 target 상태로 바꿔도 되는지.
 * 이미 target이면 false(같은 요청 재시도), 다른 상태로 처리됐으면 에러.
 */
export function shouldDecide(
  status: JoinRequestStatus,
  target: Exclude<JoinRequestStatus, 'pending'>,
): boolean {
  if (status === target) return false;
  if (status !== 'pending') throw new GroupError('request_already_decided');
  return true;
}
