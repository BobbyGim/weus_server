import { PbsWeek, PbsWeekInput } from './pbs-week.entity';

export abstract class PbsWeekRepository {
  /** date(YYYY-MM-DD)가 기간 안에 드는 본문. 없으면 null */
  abstract findOn(date: string): Promise<PbsWeek | null>;

  /** 전체, 시작일 오래된 순. after(YYYY-MM-DD)가 있으면 그보다 뒤의 것만 */
  abstract list(opts: {
    after?: string;
    limit: number;
  }): Promise<{ total: number; items: PbsWeek[] }>;

  /** 새 id. 기간 겹침·없는 절·순서 오류는 PbsWeekError */
  abstract create(input: PbsWeekInput): Promise<number>;

  /** 통째로 덮어쓴다. 없으면 pbs_week_not_found, 나머지는 create와 같다 */
  abstract update(id: number, input: PbsWeekInput): Promise<void>;
}
