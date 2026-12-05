import { Module } from '@nestjs/common';
import { ProfileRepository } from './domain/profile.repository';
import { PrismaProfileRepository } from './infrastructure/prisma-profile.repository';
import { ProfilesController } from './presentation/profiles.controller';

@Module({
  controllers: [ProfilesController],
  providers: [
    { provide: ProfileRepository, useClass: PrismaProfileRepository },
  ],
})
export class ProfilesModule {}
