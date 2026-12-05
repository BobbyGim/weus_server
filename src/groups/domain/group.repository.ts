import {
  Counted,
  GroupCategory,
  GroupChanges,
  GroupDetail,
  GroupFeed,
  GroupPreview,
  GroupSummary,
  JoinRequestStatus,
  LockedJoinRequest,
  MemberRole,
  MyJoinRequest,
  NewGroup,
  PendingJoinRequest,
  SearchParams,
} from './group.entity';

/** 그룹 데이터 접근. 권한 판단은 하지 않고 application 레이어가 한다. */
export abstract class GroupRepository {
  /** fn 안의 repo 호출은 한 트랜잭션으로 묶인다 */
  abstract transaction<T>(
    fn: (repo: GroupRepository) => Promise<T>,
  ): Promise<T>;

  // 멤버십 (삭제된 그룹은 멤버가 아닌 것으로 본다)
  abstract isMember(groupId: number, userId: string): Promise<boolean>;
  abstract isOwner(groupId: number, userId: string): Promise<boolean>;
  /** 그룹장이나 관리자인지 */
  abstract isManager(groupId: number, userId: string): Promise<boolean>;
  /** 현재 멤버의 역할을 바꾼다 */
  abstract setRole(
    groupId: number,
    userId: string,
    role: MemberRole,
  ): Promise<void>;
  abstract findActiveRole(
    groupId: number,
    userId: string,
  ): Promise<MemberRole | null>;
  abstract hasOtherActiveMembers(
    groupId: number,
    userId: string,
  ): Promise<boolean>;
  abstract markLeft(groupId: number, userId: string): Promise<void>;
  abstract removeMember(
    groupId: number,
    userId: string,
    removedBy: string,
  ): Promise<void>;
  /** 처음이면 멤버로 넣고, 나갔던 사람이면 다시 들인다 */
  abstract addOrRejoinMember(groupId: number, userId: string): Promise<void>;

  // 그룹
  /** 내 그룹 일부(최근 것부터)와 전체 수를 한 번에 */
  abstract findMyGroups(
    userId: string,
    afterId: number | undefined,
    limit: number,
  ): Promise<Counted<GroupSummary>>;
  abstract findGroupIdByClientId(
    userId: string,
    clientId: string,
  ): Promise<number | null>;
  /** 그룹과 그룹장 멤버십을 함께 만든다. 초대 코드·clientId가 겹치면 null */
  abstract insertGroupWithOwner(
    userId: string,
    group: NewGroup,
    inviteCode: string,
  ): Promise<number | null>;
  /** 검색 결과 일부(멤버 많은 순)와 조건에 맞는 전체 수를 한 번에 */
  abstract searchPublicGroups(
    userId: string,
    params: SearchParams,
  ): Promise<Counted<GroupPreview>>;
  abstract findPreviewByCode(
    userId: string,
    inviteCode: string,
  ): Promise<GroupPreview | null>;
  abstract findPublicGroup(
    userId: string,
    groupId: number,
  ): Promise<GroupPreview | null>;
  abstract findActiveGroupIdByCode(inviteCode: string): Promise<number | null>;
  abstract isPublicGroupActive(groupId: number): Promise<boolean>;
  abstract findCategories(): Promise<GroupCategory[]>;
  /** 활성 멤버(그룹장 먼저)와 프로필까지 한 번에. 삭제된 그룹이면 null */
  abstract findDetail(
    groupId: number,
    userId: string,
  ): Promise<GroupDetail | null>;
  /** 카테고리가 잘못되면 invalid_category / duplicate_category */
  abstract updateGroup(groupId: number, changes: GroupChanges): Promise<void>;
  /** 행 잠금: 같은 그룹의 수락·나가기가 동시에 돌지 않게 */
  abstract lockGroup(groupId: number): Promise<void>;
  abstract softDeleteGroup(groupId: number): Promise<void>;

  // 글
  /**
   * 그룹 글 목록(최신 글부터), 전체 글 수, 멤버 여부를 한 번에. 멤버가 아니면 글은 비어 있다.
   */
  abstract findFeed(
    groupId: number,
    userId: string,
    options: { beforeId?: number; limit: number },
  ): Promise<GroupFeed>;

  // 가입 신청
  /** 대기 중 신청이 이미 있으면 그 id */
  abstract upsertPendingJoinRequest(
    groupId: number,
    userId: string,
  ): Promise<number>;
  abstract findMyPendingJoinRequests(userId: string): Promise<MyJoinRequest[]>;
  abstract findPendingJoinRequests(
    groupId: number,
  ): Promise<PendingJoinRequest[]>;
  abstract cancelPendingJoinRequest(
    groupId: number,
    userId: string,
  ): Promise<void>;
  /** 행 잠금 후 읽는다 */
  abstract lockJoinRequest(
    requestId: number,
  ): Promise<LockedJoinRequest | null>;
  abstract setJoinRequestStatus(
    requestId: number,
    status: JoinRequestStatus,
  ): Promise<void>;
}
