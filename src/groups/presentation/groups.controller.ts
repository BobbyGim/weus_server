import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseFilters,
} from '@nestjs/common';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { ApiTags } from '@nestjs/swagger';
import { CacheFor } from '../../common/cache-control';
import {
  CreatedId,
  GroupCategory,
  GroupDetail,
  GroupPreview,
  GroupSearchPage,
  GroupSummaryPage,
  PendingJoinRequest,
} from '../domain/group.entity';
import { GroupService } from '../application/group.service';
import { JoinRequestService } from '../application/join-request.service';
import {
  ChangeRoleDto,
  CreateGroupDto,
  CursorQuery,
  InviteCodeDto,
  SearchGroupsQuery,
  TransferOwnershipDto,
  UpdateGroupDto,
} from './group.dto';
import { GroupErrorFilter } from './group-error.filter';

/** 고정 경로(mine, search, categories, preview)는 :groupId보다 먼저 선언한다 */
@ApiTags('groups')
@Controller('groups')
@Authenticated()
@UseFilters(GroupErrorFilter)
export class GroupsController {
  constructor(
    private readonly groups: GroupService,
    private readonly joinRequests: JoinRequestService,
  ) {}

  /**
   * 내 그룹 목록 (무한 스크롤)
   *
   * @remarks 내가 멤버인 그룹을 최근에 만든 순으로 준다. 나간 그룹, 삭제된 그룹은 빠진다.
   * 그룹장·관리자인 그룹은 대기 중인 가입 신청 수(pendingRequestCount)도 함께 준다 (멤버면 0).
   * 첫 요청은 cursor 없이 보내고, 목록 끝에 닿으면 직전 응답의 nextCursor를 cursor로 보내 이어 받는다.
   * 받은 items는 앞의 목록 뒤에 이어 붙인다 (앞의 데이터는 그대로 둔다). isLastPage가 true면(nextCursor가 null이면) 더 없다. total은 전체 개수.
   * @throws {400} invalid_cursor: cursor가 잘못됨 → 처음부터 다시 불러온다
   */
  @Get('mine')
  myGroups(
    @CurrentUserId() userId: string,
    @Query() q: CursorQuery,
  ): Promise<GroupSummaryPage> {
    return this.groups.myGroups(userId, q.cursor, q.limit);
  }

  /**
   * 그룹 만들기
   *
   * @remarks 만든 사람이 그룹장이 되고, 8자리 초대 코드가 자동으로 정해진다.
   * 같은 clientId로 다시 보내면 새로 만들지 않고 처음 만든 그룹 id를 준다 (네트워크 재시도 안전).
   * @throws {400} invalid_category: 없는 카테고리 / duplicate_category: 같은 카테고리를 두 번 보냄
   */
  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body() body: CreateGroupDto,
  ): Promise<CreatedId> {
    return { id: await this.groups.create(userId, body) };
  }

  /**
   * 그룹 카테고리 목록
   *
   * @remarks 그룹 만들기·수정·검색에서 고를 수 있는 카테고리. 정해진 순서대로 준다.
   * 서버가 5분 캐시해서, 관리자가 카테고리를 바꾸면 최대 5분 늦게 반영된다.
   * 응답에 Cache-Control: private, max-age=300 이 붙는다 (앱이 5분간 다시 묻지 않아도 된다).
   */
  @Get('categories')
  @CacheFor(300, 'private')
  categories(): Promise<GroupCategory[]> {
    return this.groups.categories();
  }

  /**
   * 공개 그룹 검색 (무한 스크롤)
   *
   * @remarks 공개 그룹 중 내가 멤버가 아닌 그룹을 멤버 많은 순으로 준다.
   * query는 그룹 이름 부분 일치(대소문자 무시), category는 카테고리 id로 거른다. 둘 다 비우면 전체.
   * 더 불러올 때도 query·category는 처음과 같게 보낸다. 검색어를 바꾸면 cursor 없이 처음부터 다시 부른다.
   * @throws {400} invalid_cursor: cursor가 잘못됨 → 처음부터 다시 불러온다
   */
  @Get('search')
  search(
    @CurrentUserId() userId: string,
    @Query() q: SearchGroupsQuery,
  ): Promise<GroupSearchPage> {
    return this.groups.search(userId, q);
  }

  /**
   * 초대 코드로 그룹 미리 보기
   *
   * @remarks 가입 신청 전에 그룹 이름·소개·인원과 내 상태(이미 멤버인지, 신청 대기 중인지)를 보여준다.
   * 비공개 그룹도 초대 코드가 맞으면 보인다.
   * @throws {404} group_not_found: 초대 코드에 맞는 그룹이 없음
   */
  @Get('preview')
  preview(
    @CurrentUserId() userId: string,
    @Query() q: InviteCodeDto,
  ): Promise<GroupPreview> {
    return this.groups.preview(userId, q.code);
  }

  /**
   * 그룹 상세
   *
   * @remarks 그룹 정보(이름·카테고리·인원), 초대 코드, 현재 멤버 목록(그룹장, 관리자, 멤버 순)과 내 역할(myRole)을 준다. 멤버만 볼 수 있다.
   * 그룹 화면을 열 때 글 목록(GET /groups/{groupId}/posts)과 동시에 부른다.
   * @throws {404} not_group_member: 그룹이 없거나 내가 멤버가 아님
   */
  @Get(':groupId')
  detail(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ): Promise<GroupDetail> {
    return this.groups.detail(userId, groupId);
  }

  /**
   * 그룹 수정 (이름·소개·카테고리·공개 여부)
   *
   * @remarks 그룹장만 할 수 있다. 보낸 필드만 바뀌고, categories는 보낸 목록으로 통째로 바뀐다.
   * @throws {403} not_owner: 그룹장이 아님
   * @throws {400} invalid_category: 없는 카테고리 / duplicate_category: 같은 카테고리를 두 번 보냄
   */
  @Patch(':groupId')
  update(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Body() body: UpdateGroupDto,
  ) {
    return this.groups.update(userId, groupId, body);
  }

  /**
   * 공개 그룹 미리 보기
   *
   * @remarks 검색 결과에서 그룹을 눌렀을 때 보여줄 정보와 내 상태(이미 멤버인지, 신청 대기 중인지).
   * @throws {404} group_not_found: 그룹이 없거나 공개 그룹이 아님
   */
  @Get(':groupId/public')
  publicGroup(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ): Promise<GroupPreview> {
    return this.groups.publicGroup(userId, groupId);
  }

  /**
   * 그룹 나가기
   *
   * @remarks 멤버는 바로 나간다. 그룹장은 다른 멤버가 없을 때만 나갈 수 있고, 나가면 그룹이 삭제된다.
   * 이미 나갔으면 아무 일도 하지 않는다.
   * @throws {409} owner_has_members: 그룹장인데 다른 멤버가 남아 있음
   */
  @Post(':groupId/leave')
  @HttpCode(200)
  leave(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.groups.leave(userId, groupId);
  }

  /**
   * 멤버 내보내기
   *
   * @remarks 그룹장만 할 수 있다. 이미 나간 멤버면 아무 일도 하지 않는다.
   * @throws {403} not_owner: 그룹장이 아님
   * @throws {400} cannot_remove_self: 자기 자신을 내보내려 함
   */
  @Delete(':groupId/members/:userId')
  removeMember(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.groups.removeMember(userId, groupId, targetUserId);
  }

  /**
   * 멤버 역할 바꾸기
   *
   * @remarks 그룹장만 할 수 있다. 멤버를 관리자(admin)로 올리거나 관리자를 멤버(member)로 내린다.
   * 관리자는 가입 신청을 보고 승인·거절할 수 있고, 남의 글·댓글·일정을 지울 수 있다.
   * 그룹 정보 수정, 멤버 내보내기, 역할 바꾸기, 그룹장 넘기기는 그룹장만 한다.
   * 이미 그 역할이면 아무 일도 하지 않는다.
   * @throws {403} not_owner: 그룹장이 아님
   * @throws {400} cannot_target_self: 자기 자신의 역할을 바꾸려 함
   * @throws {404} member_not_found: 대상이 이 그룹의 현재 멤버가 아님
   */
  @Patch(':groupId/members/:userId')
  changeRole(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body() body: ChangeRoleDto,
  ) {
    return this.groups.changeRole(userId, groupId, targetUserId, body.role);
  }

  /**
   * 그룹장 넘기기
   *
   * @remarks 그룹장만 할 수 있다. 대상 멤버가 새 그룹장이 되고, 넘긴 사람은 관리자가 된다.
   * 대상은 이 그룹의 현재 멤버(관리자 포함)여야 한다.
   * @throws {403} not_owner: 그룹장이 아님
   * @throws {400} cannot_target_self: 자기 자신에게 넘기려 함
   * @throws {404} member_not_found: 대상이 이 그룹의 현재 멤버가 아님
   */
  @Post(':groupId/transfer-ownership')
  @HttpCode(200)
  transferOwnership(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Body() body: TransferOwnershipDto,
  ) {
    return this.groups.transferOwnership(userId, groupId, body.userId);
  }

  /**
   * 공개 그룹에 가입 신청
   *
   * @remarks 검색으로 찾은 공개 그룹에 신청한다. 그룹장이나 관리자가 승인하면 멤버가 된다.
   * 이미 대기 중인 신청이 있으면 새로 만들지 않고 그 신청 id를 준다.
   * @throws {404} group_not_found: 그룹이 없거나 공개 그룹이 아님
   * @throws {409} already_member: 이미 멤버
   */
  @Post(':groupId/join-requests')
  async requestJoinPublic(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ): Promise<CreatedId> {
    return { id: await this.joinRequests.requestPublic(userId, groupId) };
  }

  /**
   * 대기 중인 가입 신청 목록 (그룹장·관리자용)
   *
   * @remarks 그룹장·관리자가 승인·거절할 신청들을 오래된 순으로 준다. 그룹장·관리자가 아니면 빈 목록.
   */
  @Get(':groupId/join-requests')
  pendingJoinRequests(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ): Promise<PendingJoinRequest[]> {
    return this.joinRequests.pending(userId, groupId);
  }

  /**
   * 이 그룹에 보낸 내 가입 신청 취소
   *
   * @remarks 그룹 화면에서 신청을 취소할 때 쓴다 (신청 id를 몰라도 된다). 대기 중인 신청이 없으면 아무 일도 하지 않는다.
   */
  @Delete(':groupId/join-requests/mine')
  cancelJoinRequestForGroup(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.joinRequests.cancelForGroup(userId, groupId);
  }
}
