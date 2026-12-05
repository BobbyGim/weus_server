import { Injectable } from '@nestjs/common';
import { GroupSchedule } from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';
import { GroupScheduleRepository } from '../domain/group-schedule.repository';
import { isAuthorOrManager } from './permissions';

@Injectable()
export class GroupScheduleService {
  constructor(
    private readonly groups: GroupRepository,
    private readonly schedules: GroupScheduleRepository,
  ) {}

  /** my_group_schedules */
  mine(userId: string, from: string, to: string): Promise<GroupSchedule[]> {
    return this.schedules.findMine(userId, from, to);
  }

  /** delete_group_schedule: 멤버이면서 작성자나 그룹장·관리자만. 이미 지웠으면 그대로 통과 */
  async delete(userId: string, scheduleId: number): Promise<void> {
    const schedule = await this.schedules.findAuthor(scheduleId);
    const allowed =
      schedule !== null &&
      (await this.groups.isMember(schedule.groupId, userId)) &&
      (await isAuthorOrManager(this.groups, schedule, userId));

    if (!allowed) throw new GroupError('schedule_not_found');
    await this.schedules.softDelete(scheduleId);
  }
}
