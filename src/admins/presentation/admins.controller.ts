import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../auth/supabase-auth.guard';
import { AdminOnly } from '../admin.guard';
import { Admin, AdminDetail, AdminRequest } from '../domain/admin.entity';
import { AdminRepository } from '../domain/admin.repository';
import { AdminPathParams } from './admin.dto';

export const ADMIN_ERRORS = {
  already_admin: '이미 관리자예요',
  admin_request_not_found: '대기 중인 요청을 찾을 수 없어요',
  admin_not_found: '관리자가 아니에요',
  cannot_revoke_self: '자기 자신의 관리자 권한은 뺄 수 없어요',
};

/** 관리자만 */
@ApiTags('admin')
@Controller('admin/admins')
@AdminOnly()
export class AdminsController {
  constructor(private readonly admins: AdminRepository) {}

  /**
   * 관리자 목록
   *
   * @remarks 관리자가 된 순. 한 명의 자세한 정보는 GET /admin/admins/:userId.
   * @throws {403} not_admin: 관리자가 아님
   */
  @Get()
  list(): Promise<Admin[]> {
    return this.admins.list();
  }

  /**
   * 관리자 권한 요청 목록
   *
   * @remarks 아직 승인하지 않은 요청만, 오래된 순. `id`로 승인한다.
   * @throws {403} not_admin: 관리자가 아님
   */
  @Get('requests')
  requests(): Promise<AdminRequest[]> {
    return this.admins.pendingRequests();
  }

  /**
   * 관리자 권한 승인
   *
   * @remarks 대기 중인 요청을 승인해 그 회원을 관리자로 만든다 (계정·프로필은 그대로, 바로 반영).
   * 예전에 권한을 뺀 회원이면 그 기록의 뺀 표시만 지운다 (관리자가 된 시각·승인한 관리자는 처음 것 그대로).
   * @throws {403} not_admin: 관리자가 아님
   * @throws {404} admin_request_not_found: 없거나 이미 승인된 요청
   */
  @Post('requests/:requestId/approve')
  @HttpCode(200)
  async approve(
    @CurrentUserId() userId: string,
    @Param('requestId', ParseIntPipe) requestId: number,
  ): Promise<null> {
    if (!(await this.admins.approve(requestId, userId))) {
      throw new NotFoundException({
        code: 'admin_request_not_found',
        message: ADMIN_ERRORS.admin_request_not_found,
      });
    }
    return null;
  }

  /**
   * 관리자 상세
   *
   * @remarks 관리자 한 명의 프로필(이름·이메일·닉네임)과 언제, 누가 승인했는지.
   * @throws {403} not_admin: 관리자가 아님
   * @throws {404} admin_not_found: 관리자가 아닌 회원
   */
  @Get(':userId')
  async detail(@Param() { userId }: AdminPathParams): Promise<AdminDetail> {
    const admin = await this.admins.find(userId);
    if (!admin) {
      throw new NotFoundException({
        code: 'admin_not_found',
        message: ADMIN_ERRORS.admin_not_found,
      });
    }
    return admin;
  }

  /**
   * 관리자 권한 빼기
   *
   * @remarks 회원 계정은 그대로 두고 관리자 권한만 뺀다. 바로 반영된다.
   * 기록은 지우지 않고 뺀 시각·사람을 남긴다. 다시 요청해 승인받으면 같은 기록이 되살아난다.
   * 자기 자신은 뺄 수 없다 (관리자가 아무도 없게 되는 것을 막는다).
   * @throws {403} not_admin: 관리자가 아님
   * @throws {400} cannot_revoke_self: 자기 자신
   * @throws {404} admin_not_found: 관리자가 아닌 회원
   */
  @Delete(':userId')
  async revoke(
    @CurrentUserId() me: string,
    @Param() { userId }: AdminPathParams,
  ): Promise<null> {
    if (userId === me) {
      throw new BadRequestException({
        code: 'cannot_revoke_self',
        message: ADMIN_ERRORS.cannot_revoke_self,
      });
    }
    if (!(await this.admins.revoke(userId, me))) {
      throw new NotFoundException({
        code: 'admin_not_found',
        message: ADMIN_ERRORS.admin_not_found,
      });
    }
    return null;
  }
}
