import { SharedSchedule } from './schedule.entity';

export abstract class ScheduleRepository {
  /** 삭제되지 않은 공동일정 전부 */
  abstract findShared(): Promise<SharedSchedule[]>;
}
