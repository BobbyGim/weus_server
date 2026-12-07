import {
  IsIn,
  IsInt,
  IsISO8601,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class PrayerPathParams {
  /**
   * 앱이 기도 한 번(시작~리셋)마다 만드는 uuid
   * @example "04a30708-ff40-4f23-9024-37c04c248a00"
   */
  @IsUUID()
  clientId: string;
}

export class SavePrayerDto {
  /**
   * 일시정지 시간을 뺀 누적 초 (최대 24시간)
   * @example 125
   */
  @IsInt()
  @Min(0)
  @Max(86400)
  seconds: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class PrayerSummaryQuery {
  /**
   * days를 나누는 칸: day(날짜별), week(주별, 월~일), month(달별)
   * @example "day"
   */
  @IsIn(['day', 'week', 'month'])
  period: 'day' | 'week' | 'month';
  /**
   * 시작 날짜 (YYYY-MM-DD, 한국 시간, 이 날 포함)
   * @example "2026-11-30"
   */
  @Matches(DATE)
  @IsISO8601({ strict: true })
  from: string;
  /**
   * 끝 날짜 (YYYY-MM-DD, 한국 시간, 이 날 포함). from보다 앞이면 안 된다
   * @example "2026-12-06"
   */
  @Matches(DATE)
  @IsISO8601({ strict: true })
  to: string;
}
