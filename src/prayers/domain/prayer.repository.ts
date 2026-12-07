import { PrayerPeriodTotal } from './prayer.entity';

export abstract class PrayerRepository {
  /** 기도 한 번(clientId)의 누적 초를 저장한다. 없으면 만들고, 있으면 더 큰 값으로 바꾼다 */
  abstract saveSeconds(
    userId: string,
    clientId: string,
    seconds: number,
  ): Promise<void>;

  /** from~to(YYYY-MM-DD, 한국 시간, 포함)를 period 칸으로 나눈 합계. 기록 없는 칸도 0으로, 날짜 순 */
  abstract periodTotals(
    userId: string,
    period: 'day' | 'week' | 'month',
    from: string,
    to: string,
  ): Promise<PrayerPeriodTotal[]>;
}
