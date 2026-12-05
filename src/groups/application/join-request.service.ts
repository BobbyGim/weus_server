import { Injectable } from '@nestjs/common';
import {
  JoinRequestStatus,
  MyJoinRequest,
  PendingJoinRequest,
} from '../domain/group.entity';
import { GroupError, shouldDecide } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';
import { normalizeCode } from './group.service';

@Injectable()
export class JoinRequestService {
  constructor(private readonly repo: GroupRepository) {}

  /** request_join: 초대 코드로 신청 */
  async requestByCode(userId: string, code: string): Promise<number> {
    const groupId = await this.repo.findActiveGroupIdByCode(
      normalizeCode(code),
    );
    if (groupId === null) throw new GroupError('group_not_found');
    return this.request(userId, groupId);
  }

  /** request_join_public: 공개 그룹에 바로 신청 */
  async requestPublic(userId: string, groupId: number): Promise<number> {
    if (!(await this.repo.isPublicGroupActive(groupId))) {
      throw new GroupError('group_not_found');
    }
    return this.request(userId, groupId);
  }

  /** my_join_requests */
  mine(userId: string): Promise<MyJoinRequest[]> {
    return this.repo.findMyPendingJoinRequests(userId);
  }

  /** pending_join_requests: 그룹장·관리자가 아니면 빈 목록 (RPC와 같다) */
  async pending(
    userId: string,
    groupId: number,
  ): Promise<PendingJoinRequest[]> {
    if (!(await this.repo.isManager(groupId, userId))) return [];
    return this.repo.findPendingJoinRequests(groupId);
  }

  /** cancel_join_request_for_group */
  cancelForGroup(userId: string, groupId: number): Promise<void> {
    return this.repo.cancelPendingJoinRequest(groupId, userId);
  }

  /** cancel_join_request: 본인 신청만 */
  cancel(userId: string, requestId: number): Promise<void> {
    return this.decide(requestId, 'cancelled', (req) =>
      Promise.resolve(req.userId === userId),
    );
  }

  /** approve_join_request: 그룹장·관리자만, 승인하면 멤버로 들인다 */
  approve(userId: string, requestId: number): Promise<void> {
    return this.decide(
      requestId,
      'approved',
      (req, repo) => repo.isManager(req.groupId, userId),
      (req, repo) => repo.addOrRejoinMember(req.groupId, req.userId),
    );
  }

  /** reject_join_request: 그룹장·관리자만 */
  reject(userId: string, requestId: number): Promise<void> {
    return this.decide(requestId, 'rejected', (req, repo) =>
      repo.isManager(req.groupId, userId),
    );
  }

  private async request(userId: string, groupId: number): Promise<number> {
    if (await this.repo.isMember(groupId, userId))
      throw new GroupError('already_member');
    return this.repo.upsertPendingJoinRequest(groupId, userId);
  }

  /** 신청 행을 잠그고 권한·상태를 확인한 뒤 target으로 바꾼다 */
  private decide(
    requestId: number,
    target: Exclude<JoinRequestStatus, 'pending'>,
    canAccess: (
      req: { groupId: number; userId: string },
      repo: GroupRepository,
    ) => Promise<boolean>,
    after?: (
      req: { groupId: number; userId: string },
      repo: GroupRepository,
    ) => Promise<void>,
  ): Promise<void> {
    return this.repo.transaction(async (repo) => {
      const req = await repo.lockJoinRequest(requestId);
      // 남의 신청은 없는 것처럼 (RPC와 같다)
      if (!req || !(await canAccess(req, repo)))
        throw new GroupError('request_not_found');

      if (!shouldDecide(req.status, target)) return;

      await repo.setJoinRequestStatus(requestId, target);
      await after?.(req, repo);
    });
  }
}
