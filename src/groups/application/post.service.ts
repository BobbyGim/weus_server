import { Injectable } from '@nestjs/common';
import { createOnce } from '../../common/idempotency';
import { clampLimit, decodeCursor, toPage } from '../../common/pagination';
import { NewComment, NewPost, Post, PostPage } from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';
import { PostRepository } from '../domain/post.repository';
import { isAuthorOrManager, requireMember } from './permissions';

@Injectable()
export class PostService {
  constructor(
    private readonly groups: GroupRepository,
    private readonly posts: PostRepository,
  ) {}

  /** 그룹 게시글 목록: 멤버만, 최신 글부터, 무한 스크롤 */
  async list(
    userId: string,
    groupId: number,
    cursor?: string,
    limit?: number,
  ): Promise<PostPage> {
    const before = decodeCursor(cursor, ['id']);
    const size = clampLimit(limit);
    const feed = await this.groups.findFeed(groupId, userId, {
      beforeId: before?.id,
      limit: size + 1,
    });
    if (!feed.isMember) throw new GroupError('not_group_member');

    return {
      ...toPage(feed.posts, size, (p) => ({ id: p.id })),
      total: feed.total,
    };
  }

  /** 글 상세: 멤버만, 삭제된 글은 없다 (RLS 'members read posts'와 같다) */
  async get(userId: string, groupId: number, postId: number): Promise<Post> {
    const { isMember, post } = await this.posts.findPostForMember(
      groupId,
      postId,
      userId,
    );
    if (!isMember) throw new GroupError('not_group_member');
    if (!post) throw new GroupError('post_not_found');
    return post;
  }

  /** create_post: 같은 clientId로 다시 보내면 처음 만든 글 id */
  create(userId: string, groupId: number, post: NewPost): Promise<number> {
    return createOnce({
      find: () => this.posts.findPostIdByClientId(userId, post.clientId),
      // RPC에서는 RLS insert 정책이 막던 부분
      prepare: () => requireMember(this.groups, groupId, userId),
      insert: () => this.posts.insertPost(groupId, userId, post),
    });
  }

  /** delete_post: 작성자나 그룹장·관리자만. 이미 지웠으면 그대로 통과 */
  async delete(userId: string, postId: number): Promise<void> {
    const post = await this.posts.findPostAuthor(postId);
    if (!post || !(await isAuthorOrManager(this.groups, post, userId))) {
      throw new GroupError('post_not_found');
    }
    await this.posts.softDeletePost(postId);
  }

  /** create_comment: 같은 clientId로 다시 보내면 처음 만든 댓글 id */
  createComment(
    userId: string,
    postId: number,
    comment: NewComment,
  ): Promise<number> {
    return createOnce({
      find: () => this.posts.findCommentIdByClientId(userId, comment.clientId),
      // 멤버가 아니면 글이 안 보이는 것처럼 (RLS와 같다)
      prepare: async () => {
        const groupId = await this.posts.findActivePostGroupId(postId);
        if (
          groupId === null ||
          !(await this.groups.isMember(groupId, userId))
        ) {
          throw new GroupError('post_not_found');
        }
        return groupId;
      },
      insert: (groupId) =>
        this.posts.insertComment(groupId, postId, userId, comment),
    });
  }

  /** delete_comment: 작성자나 그룹장·관리자만. 이미 지웠으면 그대로 통과 */
  async deleteComment(userId: string, commentId: number): Promise<void> {
    const comment = await this.posts.findCommentAuthor(commentId);
    if (!comment || !(await isAuthorOrManager(this.groups, comment, userId))) {
      throw new GroupError('comment_not_found');
    }
    await this.posts.softDeleteComment(commentId);
  }
}
