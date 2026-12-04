export type MemberRole = 'owner' | 'member';

export type JoinRequestStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled';

export interface GroupSummary {
  id: number;
  name: string;
  description: string;
  categories: string[];
  memberCount: number;
  /** 그룹장일 때만 대기 중 신청 수, 아니면 0 */
  pendingRequestCount: number;
}

export interface GroupSearchResult {
  id: number;
  name: string;
  description: string;
  categories: string[];
  memberCount: number;
  isMember: boolean;
  isPending: boolean;
}

export type GroupPreview = Omit<GroupSearchResult, 'id' | 'categories'>;

export interface MemberProfile {
  userId: string;
  name: string;
  nickname: string;
  /** 나간 멤버, 글·댓글만 남긴 사람은 false */
  isMember: boolean;
}

export interface GroupHeader {
  name: string;
  categories: string[];
  memberCount: number;
}

export interface PostSummary {
  id: number;
  title: string;
  authorName: string | null;
  isMine: boolean;
  commentCount: number;
  createdAt: Date;
}

export interface GroupHome {
  /** 첫 페이지(beforeId 없음)에서만 채운다 */
  group: GroupHeader | null;
  posts: PostSummary[];
}

export interface MyJoinRequest {
  id: number;
  groupName: string;
  createdAt: Date;
}

export interface PendingJoinRequest {
  id: number;
  name: string;
  nickname: string;
  createdAt: Date;
}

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

export interface NewPost {
  title: string;
  description: string;
  clientId: string;
}

export interface SearchParams {
  query: string;
  category?: string;
  afterCount?: number;
  afterId?: number;
  limit: number;
}

/** RPC들과 같은 규칙: 기본 20, 1~50 */
export const clampLimit = (limit?: number) =>
  Math.min(Math.max(limit ?? 20, 1), 50);
