import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminRepository } from './domain/admin.repository';
import { PrismaAdminRepository } from './infrastructure/prisma-admin.repository';
import { AdminAuthController } from './presentation/admin-auth.controller';
import { AdminsController } from './presentation/admins.controller';

/** 어느 모듈에서든 @AdminOnly()를 쓸 수 있게 AdminRepository를 전역으로 */
@Global()
@Module({
  imports: [AuthModule],
  controllers: [AdminsController, AdminAuthController],
  providers: [{ provide: AdminRepository, useClass: PrismaAdminRepository }],
  exports: [AdminRepository],
})
export class AdminsModule {}
