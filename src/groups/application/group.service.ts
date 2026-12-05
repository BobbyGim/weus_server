import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { createOnce } from '../../common/idempotency';
import { clampLimit, decodeCursor, toPage } from '../../common/pagination';
import {
  GroupCategory,
  GroupChanges,
  GroupDetail,
  GroupPreview,
  GroupSearchPage,
  GroupSummaryPage,
  NewGroup,
} from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';

@Injectable()
export class GroupService {
  constructor(private readonly repo: GroupRepository) {}

  /** my_groups: 최신 그룹부터, 무한 스크롤 */
  async myGroups(
    userId: string,
    cursor?: string,
    limit?: number,
  ): Promise<GroupSummaryPage> {
    const after = decodeCursor(cursor, ['id']);
    const size = clampLimit(limit);
    const { items, total } = await this.repo.findMyGroups(
      userId,
      after?.id,
      size + 1,
    );
    return { ...toPage(items, size, (g) => ({ id: g.id })), total };
  }

  /** create_group: 같은 clientId로 다시 보내면 처음 만든 그룹 id */
  create(userId: string, group: NewGroup): Promise<number> {
    return createOnce({
      find: () => this.repo.findGroupIdByClientId(userId, group.clientId),
      // 초대 코드가 겹치면 null → 새 코드로 다시 넣는다
      insert: () =>
        this.repo.insertGroupWithOwner(userId, group, newInviteCode()),
    });
  }

  /** search_groups: 공개 그룹 중 내가 멤버가 아닌 것, 인원 많은 순, 무한 스크롤 */
  async search(
    userId: string,
    params: {
      query?: string;
      category?: string;
      cursor?: string;
      limit?: number;
    },
  ): Promise<GroupSearchPage> {
    const after = decodeCursor(params.cursor, ['memberCount', 'id']);
    const size = clampLimit(params.limit);
    const { items, total } = await this.repo.searchPublicGroups(userId, {
      query: (params.query ?? '').trim().toLowerCase(),
      category: params.category,
      afterCount: after?.memberCount,
      afterId: after?.id,
      limit: size + 1,
    });
    return {
      ...toPage(items, size, (g) => ({ memberCount: g.memberCount, id: g.id })),
      total,
    };
  }

  /** preview_group */
  async preview(userId: string, code: string): Promise<GroupPreview> {
    const group = await this.repo.findPreviewByCode(
      userId,
      normalizeCode(code),
    );
    if (!group) throw new GroupError('group_not_found');
    return group;
  }

  /** preview_public_group */
  async publicGroup(userId: string, groupId: number): Promise<GroupPreview> {
    const group = await this.repo.findPublicGroup(userId, groupId);
    if (!group) throw new GroupError('group_not_found');
    return group;
  }

  /** group_categories 테이블 (정렬 순서대로) */
  categories(): Promise<GroupCategory[]> {
    return this.repo.findCategories();
  }

  /** 그룹 상세: 멤버만 (RLS 'members read groups'와 같다) */
  async detail(userId: string, groupId: number): Promise<GroupDetail> {
    const detail = await this.repo.findDetail(groupId, userId);
    // 멤버 목록에 내가 없으면 멤버가 아니다 (조회 한 번으로 확인)
    if (!detail?.members.some((m) => m.isMe)) {
      throw new GroupError('not_group_member');
    }
    return detail;
  }

  /** 그룹 수정·공개 여부 변경: 그룹장만 (RLS 'owner updates group'과 같다) */
  async update(
    userId: string,
    groupId: number,
    changes: GroupChanges,
  ): Promise<void> {
    if (!(await this.repo.isOwner(groupId, userId))) {
      throw new GroupError('not_owner');
    }
    await this.repo.updateGroup(groupId, changes);
  }

  /** leave_group: 그룹장은 혼자 남았을 때만 나갈 수 있고, 나가면 그룹이 삭제된다 */
  leave(userId: string, groupId: number): Promise<void> {
    return this.repo.transaction(async (repo) => {
      await repo.lockGroup(groupId);

      const role = await repo.findActiveRole(groupId, userId);
      if (role === null) return;

      if (role === 'owner') {
        if (await repo.hasOtherActiveMembers(groupId, userId)) {
          throw new GroupError('owner_has_members');
        }
        await repo.softDeleteGroup(groupId);
      }
      await repo.markLeft(groupId, userId);
    });
  }

  /** remove_group_member */
  async removeMember(
    userId: string,
    groupId: number,
    targetUserId: string,
  ): Promise<void> {
    if (!(await this.repo.isOwner(groupId, userId)))
      throw new GroupError('not_owner');
    if (targetUserId === userId) throw new GroupError('cannot_remove_self');

    await this.repo.removeMember(groupId, targetUserId, userId);
  }

  /** 멤버를 관리자로 올리거나 관리자를 멤버로 내린다: 그룹장만 */
  async changeRole(
    userId: string,
    groupId: number,
    targetUserId: string,
    role: 'admin' | 'member',
  ): Promise<void> {
    if (!(await this.repo.isOwner(groupId, userId)))
      throw new GroupError('not_owner');
    // 그룹장은 한 명이라 대상이 그룹장이면 나 자신이다
    if (targetUserId === userId) throw new GroupError('cannot_target_self');
    if ((await this.repo.findActiveRole(groupId, targetUserId)) === null)
      throw new GroupError('member_not_found');

    await this.repo.setRole(groupId, targetUserId, role);
  }

  /** 그룹장 넘기기: 그룹장만, 넘긴 사람은 관리자가 된다 */
  transferOwnership(
    userId: string,
    groupId: number,
    targetUserId: string,
  ): Promise<void> {
    if (targetUserId === userId)
      return Promise.reject(new GroupError('cannot_target_self'));

    return this.repo.transaction(async (repo) => {
      // 나가기·내보내기와 동시에 돌지 않게
      await repo.lockGroup(groupId);

      if (!(await repo.isOwner(groupId, userId)))
        throw new GroupError('not_owner');
      if ((await repo.findActiveRole(groupId, targetUserId)) === null)
        throw new GroupError('member_not_found');

      // 그룹장은 그룹마다 한 명(부분 유니크 인덱스)이라 먼저 내리고 올린다
      await repo.setRole(groupId, userId, 'admin');
      await repo.setRole(groupId, targetUserId, 'owner');
    });
  }
}

export const normalizeCode = (code: string) => code.trim().toUpperCase();

/** RPC와 같은 형식: uuid 앞 8자리 대문자 */
const newInviteCode = () =>
  randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
