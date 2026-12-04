import {
  GroupHeader,
  GroupPreview,
  GroupSearchResult,
  GroupSummary,
  JoinRequestStatus,
  LockedJoinRequest,
  MemberProfile,
  MemberRole,
  MyJoinRequest,
  NewGroup,
  NewPost,
  PendingJoinRequest,
  PostSummary,
  SearchParams,
} from './group';

/** 그룹 데이터 접근. 권한 판단은 하지 않고 application 레이어가 한다. */
export abstract class GroupRepository {
  /** fn 안의 repo 호출은 한 트랜잭션으로 묶인다 */
  abstract transaction<T>(
    fn: (repo: GroupRepository) => Promise<T>,
  ): Promise<T>;

  // 멤버십 (삭제된 그룹은 멤버가 아닌 것으로 본다)
  abstract isMember(groupId: number, userId: string): Promise<boolean>;
  abstract isOwner(groupId: number, userId: string): Promise<boolean>;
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
  abstract findMyGroups(
    userId: string,
    afterId: number | undefined,
    limit: number,
  ): Promise<GroupSummary[]>;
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
  abstract searchPublicGroups(
    userId: string,
    params: SearchParams,
  ): Promise<GroupSearchResult[]>;
  abstract findPreviewByCode(
    userId: string,
    inviteCode: string,
  ): Promise<GroupPreview | null>;
  abstract findPublicGroup(
    userId: string,
    groupId: number,
  ): Promise<GroupSearchResult | null>;
  abstract findActiveGroupIdByCode(inviteCode: string): Promise<number | null>;
  abstract isPublicGroupActive(groupId: number): Promise<boolean>;
  abstract findMemberProfiles(groupId: number): Promise<MemberProfile[]>;
  abstract findHeader(groupId: number): Promise<GroupHeader | null>;
  /** 행 잠금: 같은 그룹의 수락·나가기가 동시에 돌지 않게 */
  abstract lockGroup(groupId: number): Promise<void>;
  abstract softDeleteGroup(groupId: number): Promise<void>;

  // 글
  abstract findPosts(
    groupId: number,
    userId: string,
    beforeId: number | undefined,
    limit: number,
  ): Promise<PostSummary[]>;
  abstract findPostIdByClientId(
    userId: string,
    clientId: string,
  ): Promise<number | null>;
  /** clientId가 겹치면 null */
  abstract insertPost(
    groupId: number,
    userId: string,
    post: NewPost,
  ): Promise<number | null>;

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
