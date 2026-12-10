import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  AuthSession,
  ClientContext,
  SignUpResult,
} from '../domain/auth.entity';
import { AuthError } from '../domain/auth-error';
import { AuthGateway } from '../domain/auth.gateway';
import { WithdrawalRepository } from '../domain/withdrawal.repository';

/** 탈퇴한 이메일로 다시 가입하려면 기다려야 하는 기간. 익명화도 이 기간이 지난 계정만 한다 */
export const REJOIN_WAIT_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 재가입 대기 기간. 로컬 테스트용으로 REJOIN_WAIT_MINUTES(분)를 주면 그 값을 쓴다.
 * 익명화 크론은 이 값을 따르지 않는다 (DB가 운영과 같아서, 로컬 서버가 운영 계정을 일찍 지우면 안 된다)
 */
const rejoinWaitMs = () =>
  Number(process.env.REJOIN_WAIT_MINUTES) * 60_000 || REJOIN_WAIT_MS;

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly auth: AuthGateway,
    private readonly withdrawals: WithdrawalRepository,
  ) {}

  async signUp(
    input: { email: string; password: string; name: string },
    client: ClientContext,
    now = new Date(),
  ): Promise<SignUpResult> {
    if (await this.withdrewRecently(input.email, now))
      throw new AuthError('rejoin_too_soon');
    return this.auth.signUp(input, client);
  }

  async signIn(
    input: { email: string; password: string },
    client: ClientContext,
  ): Promise<AuthSession> {
    try {
      return await this.auth.signIn(input, client);
    } catch (e) {
      // 탈퇴하면 계정 이메일이 바뀌어 Supabase는 "없는 이메일"로 답한다.
      // 재가입 대기 기간 안으로만 본다: 그 뒤엔 같은 이메일로 새 계정이 있을 수 있어, 비밀번호만 틀린 사람에게 탈퇴라고 하면 안 된다
      if (
        e instanceof AuthError &&
        e.code === 'invalid_credentials' &&
        (await this.withdrewRecently(input.email))
      )
        throw new AuthError('account_withdrawn');
      throw e;
    }
  }

  private withdrewRecently(email: string, now = new Date()) {
    const since = new Date(now.getTime() - rejoinWaitMs());
    return this.withdrawals.withdrewSince(email, since);
  }

  withdraw(userId: string): Promise<void> {
    return this.withdrawals.withdraw(userId);
  }

  /** 재가입 제한(7일)이 끝난 탈퇴 계정의 개인정보를 지운다. 계정·글은 남는다 */
  @Cron('0 4 * * *', { timeZone: 'Asia/Seoul' })
  async anonymizeWithdrawn(now = new Date()): Promise<void> {
    const before = new Date(now.getTime() - REJOIN_WAIT_MS);
    const count = await this.withdrawals.anonymizeWithdrawnBefore(before);
    if (count > 0) this.logger.log(`탈퇴 계정 ${count}개 익명화`);
  }
}
