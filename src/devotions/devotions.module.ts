import { Module } from '@nestjs/common';
import { DevotionRepository } from './domain/devotion.repository';
import { PrismaDevotionRepository } from './infrastructure/prisma-devotion.repository';
import { DevotionsController } from './presentation/devotions.controller';

@Module({
  controllers: [DevotionsController],
  providers: [
    { provide: DevotionRepository, useClass: PrismaDevotionRepository },
  ],
})
export class DevotionsModule {}
