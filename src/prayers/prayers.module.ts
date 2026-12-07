import { Module } from '@nestjs/common';
import { PrayerRepository } from './domain/prayer.repository';
import { PrismaPrayerRepository } from './infrastructure/prisma-prayer.repository';
import { PrayersController } from './presentation/prayers.controller';

@Module({
  controllers: [PrayersController],
  providers: [{ provide: PrayerRepository, useClass: PrismaPrayerRepository }],
})
export class PrayersModule {}
