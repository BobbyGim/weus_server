/** 한 칸(하루·한 주·한 달) 동안 기도한 시간 합계 */
export class PrayerPeriodTotal {
  /**
   * 칸의 첫날 (한국 시간). day는 그날, week는 그 주 월요일, month는 그 달 1일.
   * 첫·마지막 칸이 from~to 밖으로 나가도 합계는 from~to 안의 기록만 센다
   * @example "2026-11-30"
   */
  date: string;
  /** 그 칸의 누적 초 합계 (기록이 없으면 0) */
  seconds: number;
  /** 그 칸의 기도 횟수 */
  count: number;
}

/** from~to 기도 시간 합계와 칸(day·week·month)별 합계 */
export class PrayerSummary {
  /**
   * 칸 단위
   * @example "week"
   */
  period: 'day' | 'week' | 'month';
  /**
   * 시작 날짜 (한국 시간, 포함)
   * @example "2026-11-01"
   */
  from: string;
  /**
   * 끝 날짜 (한국 시간, 포함)
   * @example "2026-12-31"
   */
  to: string;
  /** from~to 전체의 누적 초 합계 */
  seconds: number;
  /** from~to 전체의 기도 횟수 */
  count: number;
  /** from~to를 덮는 칸 전부, 날짜 순 (기록 없는 칸도 0으로 들어간다) */
  days: PrayerPeriodTotal[];
}
