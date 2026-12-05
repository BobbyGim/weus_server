// 응답 모델은 class로 둔다: Swagger CLI 플러그인이 *.entity.ts의 class를 읽어 스키마를 만든다.

/** 그룹장(1명) > 관리자 > 멤버 */
export type MemberRole = 'owner' | 'admin' | 'member';

export type JoinRequestStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled';

/** 그룹 카테고리 */
export class GroupCategory {
  /**
   * 카테고리 id. 그룹 생성·수정·검색에 이 값을 쓴다
   * @example "bible"
   */
  id: string;
  /**
   * 화면에 보여줄 이름
   * @example "성경공부"
   */
  name: string;
}

/** 내 그룹 목록의 한 줄 */
export class GroupSummary {
  /** 그룹 id */
  id: number;
  /** 그룹 이름 */
  name: string;
  /** 그룹 소개 (없으면 빈 문자열) */
  description: string;
  /** 카테고리 id 목록 */
  categories: string[];
  /** 현재 멤버 수 (나간 멤버 제외) */
  memberCount: number;
  /** 대기 중인 가입 신청 수. 내가 그룹장·관리자일 때만 세고, 아니면 0 */
  pendingRequestCount: number;
}

/**
 * 가입 전에 보여주는 그룹 정보.
 * 검색 결과의 한 줄, 초대 코드 미리보기, 공개 그룹 미리보기가 모두 이 모양이다.
 */
export class GroupPreview {
  /** 그룹 id (공개 그룹 가입 신청 POST /groups/{groupId}/join-requests 에 쓴다) */
  id: number;
  /** 그룹 이름 */
  name: string;
  /** 그룹 소개 (없으면 빈 문자열) */
  description: string;
  /** 카테고리 id 목록 */
  categories: string[];
  /** 현재 멤버 수 */
  memberCount: number;
  /** 내가 이미 멤버인지 (검색 결과에서는 항상 false: 내 그룹은 빠진다) */
  isMember: boolean;
  /** 내 가입 신청이 대기 중인지 */
  isPending: boolean;
}

/** 그룹 상세의 멤버 한 명 */
export class GroupMember {
  /** 사용자 id (Supabase auth uid) */
  userId: string;
  /** 이름. 프로필이 없으면 null */
  name: string | null;
  /** 닉네임. 프로필이 없으면 null */
  nickname: string | null;
  /** 그룹장인지 */
  isOwner: boolean;
  /**
   * 역할: owner(그룹장), admin(관리자), member(멤버)
   * @example "member"
   */
  role: MemberRole;
  /** 나인지 */
  isMe: boolean;
}

/** 그룹 상세 */
export class GroupDetail {
  /** 그룹 id */
  id: number;
  /** 그룹 이름 */
  name: string;
  /** 그룹 소개 (없으면 빈 문자열) */
  description: string;
  /**
   * 초대 코드 (8자리 대문자)
   * @example "A1B2C3D4"
   */
  inviteCode: string;
  /** 카테고리 id 목록 */
  categories: string[];
  /**
   * 카테고리 이름 목록 (GET /groups/categories 정렬 순서)
   * @example ["러닝", "성경 읽기"]
   */
  categoryNames: string[];
  /** 공개 그룹인지 (공개 그룹만 검색에 나온다) */
  isPublic: boolean;
  /** 현재 멤버 수 (members 길이와 같다) */
  memberCount: number;
  /** 내가 그룹장인지 */
  isOwner: boolean;
  /**
   * 내 역할: owner(그룹장), admin(관리자), member(멤버)
   * @example "member"
   */
  myRole: MemberRole;
  /** 현재 멤버 목록. 그룹장, 관리자, 멤버 순이고 같은 역할은 들어온 순 */
  members: GroupMember[];
}

/** 그룹 홈 글 목록의 한 줄 */
export class PostSummary {
  /** 글 id */
  id: number;
  /** 제목 */
  title: string;
  /** 작성자 이름. 프로필이 없으면 null */
  authorName: string | null;
  /** 내가 쓴 글인지 */
  isMine: boolean;
  /** 삭제되지 않은 댓글 수 (답글 포함) */
  commentCount: number;
  /** 작성 시각 */
  createdAt: Date;
}

// 무한 스크롤 응답 (common/pagination의 CursorPage와 같은 모양): 받은 items를 앞의 목록 뒤에 이어 붙인다.
// Swagger가 제네릭을 못 읽어서 목록마다 class를 둔다.

/** 내 그룹 목록 (무한 스크롤로 이어 받는 한 묶음) */
export class GroupSummaryPage {
  /** 이번에 받은 그룹들 (최근에 만든 그룹부터). 앞에서 받은 목록 뒤에 이어 붙인다 */
  items: GroupSummary[];
  /** 내가 속한 전체 그룹 수. 요청마다 새로 센다 */
  total: number;
  /**
   * 더 불러올 때 cursor로 그대로 보낼 값. null이면 끝까지 다 받았다 (더 불러오지 않는다)
   * @example "eyJpZCI6MTJ9"
   */
  nextCursor: string | null;
  /** 마지막 묶음인지. true면 더 불러오지 않는다 (nextCursor가 null인 것과 같다) */
  isLastPage: boolean;
}

/** 공개 그룹 검색 결과 (무한 스크롤로 이어 받는 한 묶음) */
export class GroupSearchPage {
  /** 이번에 받은 그룹들 (멤버 많은 순). 앞에서 받은 목록 뒤에 이어 붙인다 */
  items: GroupPreview[];
  /** 검색 조건(query·category)에 맞는 전체 그룹 수. 요청마다 새로 센다 */
  total: number;
  /**
   * 더 불러올 때 cursor로 그대로 보낼 값. null이면 끝까지 다 받았다 (더 불러오지 않는다)
   * @example "eyJtZW1iZXJDb3VudCI6NSwiaWQiOjEyfQ"
   */
  nextCursor: string | null;
  /** 마지막 묶음인지. true면 더 불러오지 않는다 (nextCursor가 null인 것과 같다) */
  isLastPage: boolean;
}

/** 그룹 게시글 목록 (무한 스크롤로 이어 받는 한 묶음) */
export class PostPage {
  /** 이번에 받은 글들 (최신 글부터). 앞에서 받은 목록 뒤에 이어 붙인다 */
  items: PostSummary[];
  /** 이 그룹의 전체 글 수 (삭제된 글 제외). 요청마다 새로 센다 */
  total: number;
  /**
   * 더 불러올 때 cursor로 그대로 보낼 값. null이면 끝까지 다 받았다 (더 불러오지 않는다)
   * @example "eyJpZCI6MTJ9"
   */
  nextCursor: string | null;
  /** 마지막 묶음인지. true면 더 불러오지 않는다 (nextCursor가 null인 것과 같다) */
  isLastPage: boolean;
}

/** 글 상세 */
export class Post {
  /** 글 id */
  id: number;
  /** 작성자 이름. 프로필이 없으면 null */
  authorName: string | null;
  /** 내가 쓴 글인지 */
  isMine: boolean;
  /** 제목 */
  title: string;
  /** 본문 */
  description: string;
  /** 작성 시각 */
  createdAt: Date;
}

/** 내가 보낸 대기 중 가입 신청 */
export class MyJoinRequest {
  /** 신청 id (취소할 때 쓴다) */
  id: number;
  /** 신청한 그룹 이름 */
  groupName: string;
  /** 신청 시각 */
  createdAt: Date;
}

/** 그룹장이 보는 대기 중 가입 신청 */
export class PendingJoinRequest {
  /** 신청 id (승인·거절할 때 쓴다) */
  id: number;
  /** 신청자 이름 */
  name: string;
  /** 신청자 닉네임 */
  nickname: string;
  /** 신청 시각 */
  createdAt: Date;
}

/** 그룹 공동일정 */
export class GroupSchedule {
  /** 일정 id */
  id: number;
  /** 일정이 속한 그룹 id */
  groupId: number;
  /** 일정이 속한 그룹 이름 */
  groupName: string;
  /** 제목 */
  title: string;
  /** 내용 (없으면 빈 문자열) */
  description: string;
  /**
   * 시작일
   * @example "2026-12-05"
   */
  startDate: string;
  /**
   * 종료일 (시작일과 같으면 하루 일정)
   * @example "2026-12-06"
   */
  endDate: string;
  /** 내가 수정·삭제할 수 있는지 (작성자이거나 그룹장·관리자) */
  canEdit: boolean;
  /** 작성 시각 */
  createdAt: Date;
  /** 마지막 수정 시각 */
  updatedAt: Date;
}

/** 생성 결과 */
export class CreatedId {
  /** 만든(또는 같은 clientId로 이미 만들어 둔) 항목의 id */
  id: number;
}

// ── 레포지토리 입력 ──

export interface LockedJoinRequest {
  groupId: number;
  userId: string;
  status: JoinRequestStatus;
}

export interface NewGroup {
  name: string;
  description: string;
  categories: string[];
  isPublic: boolean;
  clientId: string;
}

export interface GroupChanges {
  name?: string;
  description?: string;
  categories?: string[];
  isPublic?: boolean;
}

export interface NewPost {
  title: string;
  description: string;
  clientId: string;
}

export interface NewComment {
  parentId?: number;
  content: string;
  clientId: string;
}

/** 목록 일부와 전체 개수 (레포지토리 → 서비스) */
export interface Counted<T> {
  items: T[];
  /** 커서와 상관없이 조건에 맞는 전체 개수 */
  total: number;
}

/** 그룹 글 목록 조회 결과 (레포지토리 → 서비스) */
export interface GroupFeed {
  isMember: boolean;
  posts: PostSummary[];
  /** 전체 글 수 (삭제 제외). 멤버가 아니면 0 */
  total: number;
}

/** 삭제·권한 판단에 쓰는 글·댓글·일정의 소유 정보 */
export interface Authored {
  groupId: number;
  authorId: string | null;
}

export interface SearchParams {
  query: string;
  category?: string;
  afterCount?: number;
  afterId?: number;
  limit: number;
}
