import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated } from '../../auth/supabase-auth.guard';
import { CacheFor } from '../../common/cache-control';
import { PbsWeek } from '../domain/pbs-week.entity';
import { PbsWeekRepository } from '../domain/pbs-week.repository';
import { PbsWeekQuery } from './pbs-week.dto';

@ApiTags('pbs')
@Controller('pbs')
@Authenticated()
export class PbsWeeksController {
  constructor(private readonly weeks: PbsWeekRepository) {}

  /**
   * 날짜로 PBS 본문 조회
   *
   * @remarks `date`가 시작일~종료일 안에 드는 본문을 준다 (`date`를 비우면 오늘, 한국 날짜).
   * 관리자가 그 기간 본문을 정하지 않았으면 data가 null.
   * 본문 내용은 `bookId`·`startChapter`로 GET /bible/books/:bookId/chapters/:chapter 를 불러 읽는다.
   * 응답에 Cache-Control: private, max-age=60 이 붙는다.
   */
  @Get('week')
  @CacheFor(60, 'private')
  week(@Query() { date }: PbsWeekQuery): Promise<PbsWeek | null> {
    const today = new Date().toLocaleDateString('sv-SE', {
      timeZone: 'Asia/Seoul',
    });
    return this.weeks.findOn(date ?? today);
  }
}
