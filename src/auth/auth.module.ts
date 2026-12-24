import { Module } from '@nestjs/common';
import { AccountService } from './application/account.service';
import { AuthGateway } from './domain/auth.gateway';
import { WithdrawalRepository } from './domain/withdrawal.repository';
import { PrismaWithdrawalRepository } from './infrastructure/prisma-withdrawal.repository';
import { SupabaseAuthGateway } from './infrastructure/supabase-auth.gateway';
import { AuthController } from './presentation/auth.controller';

@Module({
  controllers: [AuthController],
  providers: [
    AccountService,
    { provide: AuthGateway, useClass: SupabaseAuthGateway },
    { provide: WithdrawalRepository, useClass: PrismaWithdrawalRepository },
  ],
  // 어드민 로그인이 같은 로그인 흐름을 쓴다
  exports: [AccountService, AuthGateway],
})
export class AuthModule {}
