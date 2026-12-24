import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  Ip,
  Post,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccountService } from '../../auth/application/account.service';
import { AuthSession, ClientContext } from '../../auth/domain/auth.entity';
import { AuthGateway } from '../../auth/domain/auth.gateway';
import { AuthErrorFilter } from '../../auth/presentation/auth-error.filter';
import { SignInDto } from '../../auth/presentation/auth.dto';
import { COMMON_ERRORS } from '../../common/api-response';
import { AdminRepository } from '../domain/admin.repository';
import { ADMIN_ERRORS } from './admins.controller';

/** 어드민 페이지 입구: 로그인과 권한 요청. 둘 다 앱과 같은 회원 계정(이메일·비밀번호)을 쓴다 */
@ApiTags('admin')
@Controller('admin/auth')
@UseFilters(AuthErrorFilter)
export class AdminAuthController {
  constructor(
    private readonly account: AccountService,
    private readonly auth: AuthGateway,
    private readonly admins: AdminRepository,
  ) {}

  /**
   * 관리자 로그인
   *
   * @remarks POST /auth/login 과 같은 계정으로 로그인하되, 관리자(admins)인 회원만 세션을 받는다.
   * 관리자가 아니면 방금 만든 세션을 끝내고 403을 준다 (권한이 필요하면 POST /admin/auth/request).
   * 받은 세션의 갱신·로그아웃은 /auth/refresh, /auth/logout 을 그대로 쓴다.
   * 관리자 API는 이 로그인과 상관없이 요청마다 관리자인지 다시 확인한다.
   * @throws {401} invalid_credentials: 이메일 또는 비밀번호가 틀림
   * @throws {403} not_admin: 관리자가 아님 / email_not_confirmed: 이메일 인증 전 / user_banned: 정지된 계정 / account_withdrawn: 탈퇴한 계정
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   */
  @Post('login')
  @HttpCode(200)
  async signIn(
    @Body() body: SignInDto,
    @Ip() ip: string,
  ): Promise<AuthSession> {
    const session = await this.account.signIn(body, { ip });
    if (await this.admins.isAdmin(session.user.id)) return session;

    await this.endSession(session, { ip });
    throw new ForbiddenException({
      code: 'not_admin',
      message: COMMON_ERRORS.not_admin,
    });
  }

  /**
   * 관리자 권한 요청
   *
   * @remarks 앱에 가입한 회원이 이메일·비밀번호로 본인을 확인하고 관리자 권한을 요청한다.
   * 관리자가 승인(POST /admin/admins/requests/:requestId/approve)하면 그때부터 관리자 로그인이 된다.
   * 이미 요청해 두었으면 그대로 성공 (요청이 늘지 않는다). 세션은 주지 않는다.
   * @throws {401} invalid_credentials: 이메일 또는 비밀번호가 틀림
   * @throws {409} already_admin: 이미 관리자
   * @throws {403} email_not_confirmed: 이메일 인증 전 / user_banned: 정지된 계정 / account_withdrawn: 탈퇴한 계정
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   */
  @Post('request')
  @HttpCode(200)
  async request(@Body() body: SignInDto, @Ip() ip: string): Promise<null> {
    // 본인 확인용으로만 로그인하고 세션은 바로 끝낸다
    const session = await this.account.signIn(body, { ip });
    await this.endSession(session, { ip });
    const { alreadyAdmin } = await this.admins.request(session.user.id);
    if (alreadyAdmin) {
      throw new ConflictException({
        code: 'already_admin',
        message: ADMIN_ERRORS.already_admin,
      });
    }
    return null;
  }

  /** 쓰지 않을 세션을 남기지 않는다 (실패해도 응답은 그대로) */
  private endSession(session: AuthSession, client: ClientContext) {
    return this.auth.signOut(session.accessToken, client).catch(() => {});
  }
}
