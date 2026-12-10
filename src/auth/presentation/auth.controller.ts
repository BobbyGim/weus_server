import {
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  Ip,
  Post,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccountService } from '../application/account.service';
import { AuthSession, SignUpResult } from '../domain/auth.entity';
import { AuthGateway } from '../domain/auth.gateway';
import { Authenticated, CurrentUserId } from '../supabase-auth.guard';
import { AuthErrorFilter } from './auth-error.filter';
import { RefreshDto, SignInDto, SignUpDto } from './auth.dto';

@ApiTags('auth')
@Controller('auth')
@UseFilters(AuthErrorFilter)
export class AuthController {
  constructor(
    private readonly auth: AuthGateway,
    private readonly account: AccountService,
  ) {}

  /**
   * 이메일 회원가입
   *
   * @remarks 가입하면 프로필(이름, 자동 닉네임)이 함께 만들어진다.
   * 지금 프로젝트는 이메일 인증을 받지 않아서 가입과 동시에 로그인된 세션을 준다.
   * 받은 accessToken으로 다른 API를 부르고, refreshToken은 안전한 저장소에 보관한다.
   * @throws {409} email_exists: 이미 가입된 이메일 (소셜 로그인으로 가입한 경우 포함)
   * @throws {400} weak_password: 비밀번호가 약함 / invalid_email: 쓸 수 없는 이메일
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   * @throws {403} signup_disabled: 가입이 막혀 있음 / rejoin_too_soon: 탈퇴한 이메일, 7일이 안 지남
   */
  @Post('signup')
  signUp(@Body() body: SignUpDto, @Ip() ip: string): Promise<SignUpResult> {
    return this.account.signUp(body, { ip });
  }

  /**
   * 이메일 로그인
   *
   * @remarks 세션(accessToken, refreshToken)을 준다. accessToken은 expiresAt까지 쓸 수 있다.
   * @throws {401} invalid_credentials: 이메일 또는 비밀번호가 틀림 (가입 안 된 이메일 포함)
   * @throws {403} email_not_confirmed: 이메일 인증 전 / user_banned: 정지된 계정 / account_withdrawn: 탈퇴한 계정 (탈퇴 7일 안, 그 뒤는 invalid_credentials)
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   */
  @Post('login')
  @HttpCode(200)
  signIn(@Body() body: SignInDto, @Ip() ip: string): Promise<AuthSession> {
    return this.account.signIn(body, { ip });
  }

  /**
   * 세션 갱신
   *
   * @remarks accessToken이 만료되면(또는 만료 직전) refreshToken으로 새 세션을 받는다.
   * refreshToken은 한 번 쓰면 바뀌므로, 응답의 새 refreshToken으로 바꿔 저장한다.
   * @throws {401} invalid_refresh_token: refreshToken이 만료·무효 → 다시 로그인
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   */
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() body: RefreshDto, @Ip() ip: string): Promise<AuthSession> {
    return this.auth.refresh(body.refreshToken, { ip });
  }

  /**
   * 로그아웃
   *
   * @remarks 이 기기의 세션을 끝내서 refreshToken을 더 쓸 수 없게 한다.
   * 이미 받은 accessToken은 만료(expiresAt)까지 남아 있으니, 앱은 저장한 토큰을 바로 지운다.
   */
  @Post('logout')
  @HttpCode(200)
  @Authenticated()
  async signOut(
    @Headers('authorization') authorization: string,
    @Ip() ip: string,
  ): Promise<void> {
    await this.auth.signOut(authorization.slice('Bearer '.length), { ip });
  }

  /**
   * 회원 탈퇴
   *
   * @remarks 계정을 지우지 않고 막는다: 다시 로그인할 수 없고 모든 기기의 refreshToken이 무효가 된다.
   * 프로필·그룹 멤버십·글·댓글·일정은 그대로 남는다. 같은 이메일은 탈퇴 7일 뒤부터 새 계정으로 가입할 수 있다
   * (예전 계정·데이터와 이어지지 않는다). 탈퇴 7일 뒤 새벽에 이름은 "탈퇴한 사용자", 닉네임은 "탈퇴…"로 바뀌고 원래 이메일 기록도 지워진다. 이미 받은 accessToken은 만료까지 남으니 앱은 저장한 토큰을 바로 지운다.
   * 이미 탈퇴했으면 아무것도 하지 않는다.
   */
  @Delete('me')
  @Authenticated()
  async withdraw(@CurrentUserId() userId: string): Promise<void> {
    await this.account.withdraw(userId);
  }
}
