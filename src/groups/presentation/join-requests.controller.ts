import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  UseFilters,
} from '@nestjs/common';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { ApiTags } from '@nestjs/swagger';
import { CreatedId, MyJoinRequest } from '../domain/group.entity';
import { JoinRequestService } from '../application/join-request.service';
import { InviteCodeDto } from './group.dto';
import { GroupErrorFilter } from './group-error.filter';

@ApiTags('join-requests')
@Controller('join-requests')
@Authenticated()
@UseFilters(GroupErrorFilter)
export class JoinRequestsController {
  constructor(private readonly joinRequests: JoinRequestService) {}

  /**
   * 초대 코드로 가입 신청
   *
   * @remarks 초대 코드로 그룹을 찾아 신청한다 (비공개 그룹도 가능). 그룹장이나 관리자가 승인하면 멤버가 된다.
   * 이미 대기 중인 신청이 있으면 새로 만들지 않고 그 신청 id를 준다.
   * @throws {404} group_not_found: 초대 코드에 맞는 그룹이 없음
   * @throws {409} already_member: 이미 멤버
   */
  @Post()
  async request(
    @CurrentUserId() userId: string,
    @Body() body: InviteCodeDto,
  ): Promise<CreatedId> {
    return { id: await this.joinRequests.requestByCode(userId, body.code) };
  }

  /**
   * 내가 보낸 대기 중 가입 신청 목록
   *
   * @remarks 아직 승인·거절되지 않은 내 신청을 최근 순으로 준다. 삭제된 그룹의 신청은 빠진다.
   */
  @Get('mine')
  mine(@CurrentUserId() userId: string): Promise<MyJoinRequest[]> {
    return this.joinRequests.mine(userId);
  }

  /**
   * 내 가입 신청 취소
   *
   * @remarks 내가 보낸 신청만 취소할 수 있다. 이미 취소한 신청이면 아무 일도 하지 않는다.
   * @throws {404} request_not_found: 신청이 없거나 내 신청이 아님
   * @throws {409} request_already_decided: 이미 승인·거절된 신청
   */
  @Delete(':requestId')
  cancel(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.cancel(userId, requestId);
  }

  /**
   * 가입 신청 승인 (그룹장·관리자용)
   *
   * @remarks 신청자를 멤버로 들인다. 나갔다가 다시 신청한 사람도 다시 들어온다.
   * 이미 승인한 신청이면 아무 일도 하지 않는다.
   * @throws {404} request_not_found: 신청이 없거나 내가 그 그룹의 그룹장·관리자가 아님
   * @throws {409} request_already_decided: 이미 거절·취소된 신청
   */
  @Post(':requestId/approve')
  @HttpCode(200)
  approve(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.approve(userId, requestId);
  }

  /**
   * 가입 신청 거절 (그룹장·관리자용)
   *
   * @remarks 이미 거절한 신청이면 아무 일도 하지 않는다.
   * @throws {404} request_not_found: 신청이 없거나 내가 그 그룹의 그룹장·관리자가 아님
   * @throws {409} request_already_decided: 이미 승인·취소된 신청
   */
  @Post(':requestId/reject')
  @HttpCode(200)
  reject(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.reject(userId, requestId);
  }
}
