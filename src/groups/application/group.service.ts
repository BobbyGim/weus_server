import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  clampLimit,
  GroupHome,
  GroupPreview,
  GroupSearchResult,
  GroupSummary,
  MemberProfile,
  NewGroup,
  NewPost,
  SearchParams,
} from '../domain/group';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';

/** 초대 코드나 clientId가 동시에 겹칠 때 다시 시도하는 횟수 */
const CREATE_ATTEMPTS = 5;

@Injectable()
export class GroupService {
  constructor(private readonly repo: GroupRepository) {}

  /** my_groups */
  myGroups(
    userId: string,
    afterId?: number,
    limit?: number,
  ): Promise<GroupSummary[]> {
    return this.repo.findMyGroups(userId, afterId, clampLimit(limit));
  }

  /** create_group: 같은 clientId로 다시 보내면 처음 만든 그룹 id */
  async create(userId: string, group: NewGroup): Promise<number> {
    for (let i = 0; i < CREATE_ATTEMPTS; i++) {
      const existing = await this.repo.findGroupIdByClientId(
        userId,
        group.clientId,
      );
      if (existing !== null) return existing;

      const id = await this.repo.insertGroupWithOwner(
        userId,
        group,
        newInviteCode(),
      );
      if (id !== null) return id;
    }
    throw new Error('create_group: unique conflict kept repeating');
  }

  /** search_groups: 공개 그룹 중 내가 멤버가 아닌 것, (인원, id) 커서 */
  search(
    userId: string,
    params: Partial<SearchParams>,
  ): Promise<GroupSearchResult[]> {
    return this.repo.searchPublicGroups(userId, {
      ...params,
      query: (params.query ?? '').trim().toLowerCase(),
      limit: clampLimit(params.limit),
    });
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
  async publicGroup(
    userId: string,
    groupId: number,
  ): Promise<GroupSearchResult> {
    const group = await this.repo.findPublicGroup(userId, groupId);
    if (!group) throw new GroupError('group_not_found');
    return group;
  }

  /** group_member_profiles: 멤버가 아니면 빈 목록 (RPC와 같다) */
  async memberProfiles(
    userId: string,
    groupId: number,
  ): Promise<MemberProfile[]> {
    if (!(await this.repo.isMember(groupId, userId))) return [];
    return this.repo.findMemberProfiles(groupId);
  }

  /** group_home */
  async home(
    userId: string,
    groupId: number,
    beforeId?: number,
    limit?: number,
  ): Promise<GroupHome> {
    await this.requireMember(groupId, userId);

    const [group, posts] = await Promise.all([
      beforeId === undefined ? this.repo.findHeader(groupId) : null,
      this.repo.findPosts(groupId, userId, beforeId, clampLimit(limit)),
    ]);
    return { group, posts };
  }

  /** create_post: 같은 clientId로 다시 보내면 처음 만든 글 id */
  async createPost(
    userId: string,
    groupId: number,
    post: NewPost,
  ): Promise<number> {
    const existing = await this.repo.findPostIdByClientId(
      userId,
      post.clientId,
    );
    if (existing !== null) return existing;

    // RPC에서는 RLS insert 정책이 막던 부분
    await this.requireMember(groupId, userId);

    const id = await this.repo.insertPost(groupId, userId, post);
    // 같은 요청이 동시에 들어와 다른 쪽이 먼저 넣었다
    return id ?? (await this.repo.findPostIdByClientId(userId, post.clientId))!;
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

  private async requireMember(groupId: number, userId: string) {
    if (!(await this.repo.isMember(groupId, userId))) {
      throw new GroupError('not_group_member');
    }
  }
}

export const normalizeCode = (code: string) => code.trim().toUpperCase();

/** RPC와 같은 형식: uuid 앞 8자리 대문자 */
const newInviteCode = () =>
  randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
