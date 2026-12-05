import { Module } from '@nestjs/common';
import { AuthGateway } from './domain/auth.gateway';
import { SupabaseAuthGateway } from './infrastructure/supabase-auth.gateway';
import { AuthController } from './presentation/auth.controller';

@Module({
  controllers: [AuthController],
  providers: [{ provide: AuthGateway, useClass: SupabaseAuthGateway }],
})
export class AuthModule {}
