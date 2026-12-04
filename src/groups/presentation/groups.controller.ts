import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUserId,
  SupabaseAuthGuard,
} from '../../auth/supabase-auth.guard';
import { GroupService } from '../application/group.service';
import { JoinRequestService } from '../application/join-request.service';
import {
  CreateGroupDto,
  CreatePostDto,
  GroupHomeQuery,
  InviteCodeDto,
  MyGroupsQuery,
  SearchGroupsQuery,
} from './dto';
import { GroupErrorFilter } from './group-error.filter';

@Controller('groups')
@UseGuards(SupabaseAuthGuard)
@UseFilters(GroupErrorFilter)
export class GroupsController {
  constructor(
    private readonly groups: GroupService,
    private readonly joinRequests: JoinRequestService,
  ) {}

  // 고정 경로를 :groupId보다 먼저 둔다

  @Get('mine')
  myGroups(@CurrentUserId() userId: string, @Query() q: MyGroupsQuery) {
    return this.groups.myGroups(userId, q.afterId, q.limit);
  }

  @Post()
  async create(@CurrentUserId() userId: string, @Body() body: CreateGroupDto) {
    return { id: await this.groups.create(userId, body) };
  }

  @Get('search')
  search(@CurrentUserId() userId: string, @Query() q: SearchGroupsQuery) {
    return this.groups.search(userId, q);
  }

  @Get('preview')
  preview(@CurrentUserId() userId: string, @Query() q: InviteCodeDto) {
    return this.groups.preview(userId, q.code);
  }

  @Get(':groupId/public')
  publicGroup(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.groups.publicGroup(userId, groupId);
  }

  @Get(':groupId/member-profiles')
  memberProfiles(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.groups.memberProfiles(userId, groupId);
  }

  @Get(':groupId/home')
  home(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Query() q: GroupHomeQuery,
  ) {
    return this.groups.home(userId, groupId, q.beforeId, q.limit);
  }

  @Post(':groupId/posts')
  async createPost(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Body() body: CreatePostDto,
  ) {
    return { id: await this.groups.createPost(userId, groupId, body) };
  }

  @Post(':groupId/leave')
  @HttpCode(204)
  leave(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.groups.leave(userId, groupId);
  }

  @Delete(':groupId/members/:userId')
  @HttpCode(204)
  removeMember(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.groups.removeMember(userId, groupId, targetUserId);
  }

  // ── 그룹 단위 가입 신청 ──

  @Post(':groupId/join-requests')
  async requestJoinPublic(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return { id: await this.joinRequests.requestPublic(userId, groupId) };
  }

  @Get(':groupId/join-requests')
  pendingJoinRequests(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.joinRequests.pending(userId, groupId);
  }

  @Delete(':groupId/join-requests/mine')
  @HttpCode(204)
  cancelJoinRequestForGroup(
    @CurrentUserId() userId: string,
    @Param('groupId', ParseIntPipe) groupId: number,
  ) {
    return this.joinRequests.cancelForGroup(userId, groupId);
  }
}
