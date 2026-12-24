import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { COMMON_ERRORS } from '../common/api-response';
import { AdminRepository } from './domain/admin.repository';

/** SupabaseAuthGuard 뒤에서: 로그인한 회원이 admins에 있는지 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly admins: AdminRepository) {}

  async canActivate(ctx: ExecutionContext) {
    const { userId } = ctx
      .switchToHttp()
      .getRequest<Request & { userId?: string }>();
    if (userId && (await this.admins.isAdmin(userId))) return true;
    throw new ForbiddenException({
      code: 'not_admin',
      message: COMMON_ERRORS.not_admin,
    });
  }
}

/** 관리자만: 로그인 확인 + admins 테이블에 있는지 */
export const AdminOnly = () =>
  applyDecorators(UseGuards(SupabaseAuthGuard, AdminGuard), ApiBearerAuth());
