import { Injectable } from '@nestjs/common';
import { ClientContext, SignUpResult } from '../domain/auth.entity';
import { AuthError } from '../domain/auth-error';
import { AuthGateway } from '../domain/auth.gateway';
import { WithdrawalRepository } from '../domain/withdrawal.repository';

/** 탈퇴한 이메일로 다시 가입하려면 기다려야 하는 기간 */
export const REJOIN_WAIT_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AccountService {
  constructor(
    private readonly auth: AuthGateway,
    private readonly withdrawals: WithdrawalRepository,
  ) {}

  async signUp(
    input: { email: string; password: string; name: string },
    client: ClientContext,
    now = new Date(),
  ): Promise<SignUpResult> {
    const since = new Date(now.getTime() - REJOIN_WAIT_MS);
    if (await this.withdrawals.withdrewSince(input.email, since))
      throw new AuthError('rejoin_too_soon');
    return this.auth.signUp(input, client);
  }

  withdraw(userId: string): Promise<void> {
    return this.withdrawals.withdraw(userId);
  }
}
