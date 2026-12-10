import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { COMMON_ERRORS } from '../common/api-response';

type AuthedRequest = Request & { userId?: string };

/**
 * Flutter가 보내는 Supabase 액세스 토큰(Authorization: Bearer)을 검증한다.
 * 프로젝트 JWKS(비대칭 키)로 서명을 확인하고, sub를 userId로 쓴다 (RPC의 auth.uid()).
 */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly issuer: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(config: ConfigService) {
    this.issuer = `${config.getOrThrow<string>('SUPABASE_URL')}/auth/v1`;
    this.jwks = createRemoteJWKSet(
      new URL(`${this.issuer}/.well-known/jwks.json`),
    );
  }

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) throw unauthorized();

    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: 'authenticated',
      });
      if (!payload.sub) throw new Error('no sub');
      req.userId = payload.sub;
      return true;
    } catch {
      throw unauthorized();
    }
  }
}

const unauthorized = () =>
  new UnauthorizedException({
    code: 'unauthorized',
    message: COMMON_ERRORS.unauthorized,
  });

/** SupabaseAuthGuard가 확인한 사용자 id */
export const CurrentUserId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthedRequest>().userId!,
);

/** 로그인이 필요한 컨트롤러·메서드: 토큰 검증 + Swagger 자물쇠 표시 */
export const Authenticated = () =>
  applyDecorators(UseGuards(SupabaseAuthGuard), ApiBearerAuth());
