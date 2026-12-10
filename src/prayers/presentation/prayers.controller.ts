import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { PrayerSummary } from '../domain/prayer.entity';
import { PrayerRepository } from '../domain/prayer.repository';
import {
  PrayerSummaryQuery,
  PrayerPathParams,
  SavePrayerDto,
} from './prayer.dto';

export const PRAYER_ERRORS = {
  invalid_range: '기간이 올바르지 않아요 (일별은 최대 366일)',
};

@ApiTags('prayers')
@Controller('me/prayers')
@Authenticated()
export class PrayersController {
  constructor(private readonly prayers: PrayerRepository) {}

  /**
   * 내 기도 시간 합계 (일별·주별·월별)
   *
   * @remarks `from`~`to` 전체 합계(`seconds`, `count`)와, 그 기간을 `period` 칸으로 나눈 합계(`days`)를 준다.
   * day는 날짜마다, week는 주(월~일)마다, month는 달마다 한 칸이고, 기록이 없는 칸도 0으로 들어간다.
   * 마지막 저장 시각(updated_at)을 한국 시간으로 바꿔 나누므로, 날을 걸쳐 잰 기도는 마지막으로 저장된 날에 들어간다.
   * day는 한 번에 최대 366일까지.
   * @throws {400} invalid_range: to가 from보다 앞이거나, day인데 366일을 넘음
   */
  @Get('summary')
  async summary(
    @CurrentUserId() userId: string,
    @Query() { period, from, to }: PrayerSummaryQuery,
  ): Promise<PrayerSummary> {
    const span = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (span < 1 || (period === 'day' && span > 366)) {
      throw new BadRequestException({
        code: 'invalid_range',
        message: PRAYER_ERRORS.invalid_range,
      });
    }
    const days = await this.prayers.periodTotals(userId, period, from, to);
    return {
      period,
      from,
      to,
      seconds: days.reduce((sum, d) => sum + d.seconds, 0),
      count: days.reduce((sum, d) => sum + d.count, 0),
      days,
    };
  }

  /**
   * 기도 시간 저장
   *
   * @remarks 기도 한 번마다 앱이 만든 `clientId`(uuid)로 누적 초를 덮어쓴다. 처음 부르면 기록이 생긴다.
   * 앱은 타이머가 도는 동안 몇 초마다, 그리고 일시정지·백그라운드로 갈 때 부른다.
   * 그래서 멈추지 않고 앱을 꺼도 마지막으로 보낸 시간이 남는다.
   * 이미 저장된 값보다 작으면 무시한다 (늦게 도착한 요청 대비). 초기화 후 다시 재면 새 `clientId`를 쓴다.
   */
  @Put(':clientId')
  async save(
    @CurrentUserId() userId: string,
    @Param() { clientId }: PrayerPathParams,
    @Body() body: SavePrayerDto,
  ): Promise<null> {
    await this.prayers.saveSeconds(userId, clientId, body.seconds);
    return null;
  }
}
