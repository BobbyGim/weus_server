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
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUserId,
  SupabaseAuthGuard,
} from '../../auth/supabase-auth.guard';
import { JoinRequestService } from '../application/join-request.service';
import { InviteCodeDto } from './dto';
import { GroupErrorFilter } from './group-error.filter';

@Controller('join-requests')
@UseGuards(SupabaseAuthGuard)
@UseFilters(GroupErrorFilter)
export class JoinRequestsController {
  constructor(private readonly joinRequests: JoinRequestService) {}

  /** 초대 코드로 신청 */
  @Post()
  async request(@CurrentUserId() userId: string, @Body() body: InviteCodeDto) {
    return { id: await this.joinRequests.requestByCode(userId, body.code) };
  }

  @Get('mine')
  mine(@CurrentUserId() userId: string) {
    return this.joinRequests.mine(userId);
  }

  @Delete(':requestId')
  @HttpCode(204)
  cancel(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.cancel(userId, requestId);
  }

  @Post(':requestId/approve')
  @HttpCode(204)
  approve(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.approve(userId, requestId);
  }

  @Post(':requestId/reject')
  @HttpCode(204)
  reject(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.joinRequests.reject(userId, requestId);
  }
}
