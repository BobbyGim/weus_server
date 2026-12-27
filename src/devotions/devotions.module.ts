import { Module } from '@nestjs/common';
import { DevotionService } from './application/devotion.service';
import { DevotionRepository } from './domain/devotion.repository';
import { PrismaDevotionRepository } from './infrastructure/prisma-devotion.repository';
import { DevotionDetailController } from './presentation/devotion-detail.controller';
import { DevotionsController } from './presentation/devotions.controller';

@Module({
  controllers: [DevotionsController, DevotionDetailController],
  providers: [
    DevotionService,
    { provide: DevotionRepository, useClass: PrismaDevotionRepository },
  ],
})
export class DevotionsModule {}
