import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { PostService } from '../application/post.service';
import { CreatedId, Post as GroupPost, PostPage } from '../domain/group.entity';
import { CreateCommentDto, CreatePostDto, CursorQuery } from './group.dto';
import { GroupErrorFilter } from './group-error.filter';

@ApiTags('posts')
@Controller()
@Authenticated()
@UseFilters(GroupErrorFilter)
export class PostsController {
  constructor(private readonly posts: PostService) {}

  /**
   * 그룹 게시글 목록 (무한 스크롤)
   *
   * @remarks 그룹 화면의 글 목록. 최신 글부터 주고, 삭제된 글은 빠진다. 멤버만 볼 수 있다.
   * 첫 요청은 cursor 없이 보내고, 목록 끝에 닿으면 직전 응답의 nextCursor를 cursor로 보내 이어 받는다.
   * 받은 items는 앞의 목록 뒤에 이어 붙인다 (앞의 데이터는 그대로 둔다). isLastPage가 true면(nextCursor가 null이면) 더 없다. total은 전체 개수.
   * 그룹 화면을 열 때 그룹 정보(GET /groups/{groupId})와 동시에 부른다.
   * @throws {404} not_group_member: 그룹이 없거나 내가 멤버가 아님
   * @throws {400} invalid_cursor: cursor가 잘못됨 → 처음부터 다시 불러온다
   */
  @Get('groups/:groupId/posts')
  list(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Query() q: CursorQuery,
  ): Promise<PostPage> {
    return this.posts.list(userId, groupId, q.cursor, q.limit);
  }

  /**
   * 글 쓰기
   *
   * @remarks 그룹 멤버만 쓸 수 있다.
   * 같은 clientId로 다시 보내면 새로 만들지 않고 처음 만든 글 id를 준다 (네트워크 재시도 안전).
   * @throws {404} not_group_member: 그룹이 없거나 내가 멤버가 아님
   */
  @Post('groups/:groupId/posts')
  async create(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Body() body: CreatePostDto,
  ): Promise<CreatedId> {
    return { id: await this.posts.create(userId, groupId, body) };
  }

  /**
   * 글 상세
   *
   * @remarks 멤버만 볼 수 있다. 삭제된 글은 없는 것으로 본다.
   * @throws {404} not_group_member: 그룹이 없거나 내가 멤버가 아님 / post_not_found: 글이 없거나 삭제됨
   */
  @Get('groups/:groupId/posts/:postId')
  get(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Param('postId', ParseIntPipe) postId: number,
  ): Promise<GroupPost> {
    return this.posts.get(userId, groupId, postId);
  }

  /**
   * 글 삭제
   *
   * @remarks 작성자나 그룹장·관리자만 지울 수 있다. 실제로 지우지 않고 삭제 표시만 한다. 이미 지운 글이면 아무 일도 하지 않는다.
   * @throws {404} post_not_found: 글이 없거나 지울 권한이 없음
   */
  @Delete('posts/:postId')
  delete(
    @CurrentUserId() userId: string,
    @Param('postId', ParseIntPipe) postId: number,
  ) {
    return this.posts.delete(userId, postId);
  }

  /**
   * 댓글·답글 쓰기
   *
   * @remarks 그 글이 있는 그룹의 멤버만 쓸 수 있다. 답글이면 parentId에 같은 글의 댓글 id를 넣는다.
   * 같은 clientId로 다시 보내면 처음 만든 댓글 id를 준다 (네트워크 재시도 안전).
   * @throws {404} post_not_found: 글이 없거나 삭제됐거나 내가 멤버가 아님
   * @throws {400} invalid_parent_comment: 부모 댓글이 없거나 삭제됐거나 다른 글의 댓글
   */
  @Post('posts/:postId/comments')
  async createComment(
    @CurrentUserId() userId: string,
    @Param('postId', ParseIntPipe) postId: number,
    @Body() body: CreateCommentDto,
  ): Promise<CreatedId> {
    return { id: await this.posts.createComment(userId, postId, body) };
  }

  /**
   * 댓글 삭제
   *
   * @remarks 작성자나 그룹장·관리자만 지울 수 있다. 답글 구조를 지키려고 행은 남기고 내용만 비운다. 이미 지운 댓글이면 아무 일도 하지 않는다.
   * @throws {404} comment_not_found: 댓글이 없거나 지울 권한이 없음
   */
  @Delete('comments/:commentId')
  deleteComment(
    @CurrentUserId() userId: string,
    @Param('commentId', ParseIntPipe) commentId: number,
  ) {
    return this.posts.deleteComment(userId, commentId);
  }
}
