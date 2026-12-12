import { Module } from '@nestjs/common';
import { BibleRepository } from './domain/bible.repository';
import { PrismaBibleRepository } from './infrastructure/prisma-bible.repository';
import { BibleController } from './presentation/bible.controller';

@Module({
  controllers: [BibleController],
  providers: [{ provide: BibleRepository, useClass: PrismaBibleRepository }],
})
export class BibleModule {}
