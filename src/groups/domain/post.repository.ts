import { Authored, NewComment, NewPost, Post } from './group.entity';

/** 글·댓글 데이터 접근. 권한 판단은 application 레이어가 한다. */
export abstract class PostRepository {
  /** 멤버 여부와 삭제되지 않은 글을 한 번에. 멤버가 아니면 post는 null */
  abstract findPostForMember(
    groupId: number,
    postId: number,
    userId: string,
  ): Promise<{ isMember: boolean; post: Post | null }>;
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
  /** 삭제된 글도 찾는다 (삭제 재시도용) */
  abstract findPostAuthor(postId: number): Promise<Authored | null>;
  abstract softDeletePost(postId: number): Promise<void>;

  /** 삭제되지 않은 글의 그룹 id */
  abstract findActivePostGroupId(postId: number): Promise<number | null>;
  abstract findCommentIdByClientId(
    userId: string,
    clientId: string,
  ): Promise<number | null>;
  /**
   * clientId가 겹치면 null.
   * 부모 댓글이 없거나 삭제됐으면 invalid_parent_comment.
   */
  abstract insertComment(
    groupId: number,
    postId: number,
    userId: string,
    comment: NewComment,
  ): Promise<number | null>;
  abstract findCommentAuthor(commentId: number): Promise<Authored | null>;
  /** 내용을 비우고 삭제 표시 (답글 구조는 남긴다) */
  abstract softDeleteComment(commentId: number): Promise<void>;
}
