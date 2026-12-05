import { Injectable } from '@nestjs/common';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../prisma/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { NewComment, NewPost, Post } from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { PostRepository } from '../domain/post.repository';
import { isActiveMember, toAuthored } from './sql';

/** postgres 롤로 붙어 RLS가 적용되지 않는다. 권한 확인은 application 레이어에서 한다. */
@Injectable()
export class PrismaPostRepository extends PostRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async findPostForMember(groupId: number, postId: number, userId: string) {
    // 멤버 확인 + 글 + 작성자 이름을 한 번에. 항상 한 줄이 나온다
    const [r] = await this.db.$queryRaw<
      {
        is_member: boolean;
        id: bigint | null;
        title: string;
        description: string;
        created_at: Date;
        is_mine: boolean;
        author_name: string | null;
      }[]
    >`
      select ${isActiveMember(groupId, userId)} as is_member,
        p.id, p.title, p.description, p.created_at,
        coalesce(p.author_id = ${userId}::uuid, false) as is_mine,
        pr.name as author_name
      from (select 1) as one
      left join public.group_posts p
        on p.id = ${postId} and p.group_id = ${groupId} and p.deleted_at is null
      left join public.profiles pr on pr.id = p.author_id`;

    // 멤버가 아니면 글이 있어도 보여주지 않는다
    if (!r.is_member || r.id === null) {
      return { isMember: r.is_member, post: null };
    }
    const post: Post = {
      id: Number(r.id),
      authorName: r.author_name,
      isMine: r.is_mine,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
    };
    return { isMember: true, post };
  }

  async findPostIdByClientId(userId: string, clientId: string) {
    const p = await this.db.group_posts.findFirst({
      where: { author_id: userId, client_id: clientId },
      select: { id: true },
    });
    return p ? Number(p.id) : null;
  }

  async insertPost(groupId: number, userId: string, post: NewPost) {
    try {
      const { id } = await this.db.group_posts.create({
        data: {
          group_id: groupId,
          author_id: userId,
          title: post.title,
          description: post.description,
          client_id: post.clientId,
        },
        select: { id: true },
      });
      return Number(id);
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  async findPostAuthor(postId: number) {
    const p = await this.db.group_posts.findUnique({
      where: { id: postId },
      select: { group_id: true, author_id: true },
    });
    return toAuthored(p);
  }

  async softDeletePost(postId: number) {
    await this.db.group_posts.updateMany({
      where: { id: postId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }

  async findActivePostGroupId(postId: number) {
    const p = await this.db.group_posts.findFirst({
      where: { id: postId, deleted_at: null },
      select: { group_id: true },
    });
    return p ? Number(p.group_id) : null;
  }

  async findCommentIdByClientId(userId: string, clientId: string) {
    const c = await this.db.group_post_comments.findFirst({
      where: { author_id: userId, client_id: clientId },
      select: { id: true },
    });
    return c ? Number(c.id) : null;
  }

  async insertComment(
    groupId: number,
    postId: number,
    userId: string,
    comment: NewComment,
  ) {
    try {
      return await this.db.$transaction(async (tx) => {
        // 글과 부모 댓글이 살아 있는지 확인하고, 넣는 동안 삭제되지 않게 잠근다
        // (for share: 다른 요청의 삭제(update)는 이 트랜잭션이 끝날 때까지 기다린다)
        const [post] = await tx.$queryRaw<unknown[]>`
          select 1 from public.group_posts
          where id = ${postId} and deleted_at is null
          for share`;
        if (!post) throw new GroupError('post_not_found');

        if (comment.parentId != null) {
          const [parent] = await tx.$queryRaw<unknown[]>`
            select 1 from public.group_post_comments
            where id = ${comment.parentId} and deleted_at is null
            for share`;
          if (!parent) throw new GroupError('invalid_parent_comment');
        }

        const { id } = await tx.group_post_comments.create({
          data: {
            group_id: groupId,
            post_id: postId,
            parent_id: comment.parentId ?? null,
            author_id: userId,
            content: comment.content,
            client_id: comment.clientId,
          },
          select: { id: true },
        });
        return Number(id);
      });
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      // 다른 글의 댓글을 부모로 주면 FK(post_id, parent_id)에 걸린다
      if (isForeignKeyViolation(e)) {
        throw new GroupError('invalid_parent_comment');
      }
      throw e;
    }
  }

  async findCommentAuthor(commentId: number) {
    const c = await this.db.group_post_comments.findUnique({
      where: { id: commentId },
      select: { group_id: true, author_id: true },
    });
    return toAuthored(c);
  }

  async softDeleteComment(commentId: number) {
    // RPC와 같다: 이미 지운 댓글이면 삭제 시각은 그대로 두고 내용만 비운다
    await this.db.$executeRaw`
      update public.group_post_comments
      set deleted_at = coalesce(deleted_at, now()), content = ''
      where id = ${commentId}`;
  }
}
