import { Module } from '@nestjs/common';
import { PbsWeekRepository } from './domain/pbs-week.repository';
import { PrismaPbsWeekRepository } from './infrastructure/prisma-pbs-week.repository';
import { AdminPbsWeeksController } from './presentation/admin-pbs-weeks.controller';
import { PbsWeeksController } from './presentation/pbs-weeks.controller';

@Module({
  controllers: [PbsWeeksController, AdminPbsWeeksController],
  providers: [
    { provide: PbsWeekRepository, useClass: PrismaPbsWeekRepository },
  ],
})
export class PbsWeeksModule {}
