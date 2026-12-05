import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Ip,
  Post,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthSession, SignUpResult } from '../domain/auth.entity';
import { AuthGateway } from '../domain/auth.gateway';
import { Authenticated } from '../supabase-auth.guard';
import { AuthErrorFilter } from './auth-error.filter';
import { RefreshDto, SignInDto, SignUpDto } from './auth.dto';

@ApiTags('auth')
@Controller('auth')
@UseFilters(AuthErrorFilter)
export class AuthController {
  constructor(private readonly auth: AuthGateway) {}

  /**
   * 이메일 회원가입
   *
   * @remarks 가입하면 프로필(이름, 자동 닉네임)이 함께 만들어진다.
   * 지금 프로젝트는 이메일 인증을 받지 않아서 가입과 동시에 로그인된 세션을 준다.
   * 받은 accessToken으로 다른 API를 부르고, refreshToken은 안전한 저장소에 보관한다.
   * @throws {409} email_exists: 이미 가입된 이메일 (소셜 로그인으로 가입한 경우 포함)
   * @throws {400} weak_password: 비밀번호가 약함 / invalid_email: 쓸 수 없는 이메일
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   * @throws {403} signup_disabled: 가입이 막혀 있음
   */
  @Post('signup')
  signUp(@Body() body: SignUpDto, @Ip() ip: string): Promise<SignUpResult> {
    return this.auth.signUp(body, { ip });
  }

  /**
   * 이메일 로그인
   *
   * @remarks 세션(accessToken, refreshToken)을 준다. accessToken은 expiresAt까지 쓸 수 있다.
   * @throws {401} invalid_credentials: 이메일 또는 비밀번호가 틀림 (가입 안 된 이메일 포함)
   * @throws {403} email_not_confirmed: 이메일 인증 전 / user_banned: 정지된 계정
   * @throws {429} too_many_requests: 요청이 너무 많음 → 잠시 후 다시
   */
  @Post('login')
  @HttpCode(200)
  signIn(@Body() body: SignInDto, @Ip() ip: string): Promise<AuthSession> {
    return this.auth.signIn(body, { ip });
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
}
