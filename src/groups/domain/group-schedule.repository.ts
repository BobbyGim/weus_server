import { Authored, GroupSchedule } from './group.entity';

/** 그룹 공동일정 데이터 접근. 권한 판단은 application 레이어가 한다. */
export abstract class GroupScheduleRepository {
  /** 내가 멤버인 그룹들의 일정 중 [from, to]와 겹치는 것 (날짜는 YYYY-MM-DD) */
  abstract findMine(
    userId: string,
    from: string,
    to: string,
  ): Promise<GroupSchedule[]>;
  /** 삭제된 일정도 찾는다 (삭제 재시도용) */
  abstract findAuthor(scheduleId: number): Promise<Authored | null>;
  abstract softDelete(scheduleId: number): Promise<void>;
}
