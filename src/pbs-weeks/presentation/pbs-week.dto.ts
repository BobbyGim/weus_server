import {
  IsInt,
  IsISO8601,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class PbsWeekQuery {
  /**
   * 이 날짜(YYYY-MM-DD, 한국 시간)가 시작일~종료일 안에 드는 본문을 찾는다. 비우면 오늘
   * @example "2026-12-22"
   */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date?: string;
}

/** 기간과 본문 전체. 수정할 때도 모든 칸을 보낸다 */
export class SavePbsWeekDto {
  /**
   * 시작일 (YYYY-MM-DD, 이 날 포함)
   * @example "2026-12-27"
   */
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  startDate!: string;
  /**
   * 종료일 (YYYY-MM-DD, 이 날 포함). 시작일보다 앞이면 안 된다
   * @example "2027-01-02"
   */
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  endDate!: string;
  /**
   * 권 id (GET /bible/books 의 id)
   * @example 1
   */
  @IsInt() @Min(1) @Max(66) bookId!: number;
  /**
   * 시작 장
   * @example 3
   */
  @IsInt() @Min(1) @Max(150) startChapter!: number;
  /**
   * 시작 절
   * @example 1
   */
  @IsInt() @Min(1) @Max(176) startVerse!: number;
  /**
   * 끝 장. 끝 장·절이 시작 장·절보다 앞이면 안 된다
   * @example 3
   */
  @IsInt() @Min(1) @Max(150) endChapter!: number;
  /**
   * 끝 절
   * @example 24
   */
  @IsInt() @Min(1) @Max(176) endVerse!: number;
}
