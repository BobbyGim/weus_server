import { Module } from '@nestjs/common';
import { ScheduleRepository } from './domain/schedule.repository';
import { PrismaScheduleRepository } from './infrastructure/prisma-schedule.repository';
import { SchedulesController } from './presentation/schedules.controller';

@Module({
  controllers: [SchedulesController],
  providers: [
    { provide: ScheduleRepository, useClass: PrismaScheduleRepository },
  ],
})
export class SchedulesModule {}
