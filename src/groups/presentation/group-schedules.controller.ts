import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { GroupScheduleService } from '../application/group-schedule.service';
import { GroupSchedule } from '../domain/group.entity';
import { ScheduleRangeQuery } from './group.dto';
import { GroupErrorFilter } from './group-error.filter';

@ApiTags('group-schedules')
@Controller('group-schedules')
@Authenticated()
@UseFilters(GroupErrorFilter)
export class GroupSchedulesController {
  constructor(private readonly schedules: GroupScheduleService) {}

  /**
   * 내 그룹들의 공동일정 (기간)
   *
   * @remarks 내가 멤버인 모든 그룹의 일정 중 from~to 기간과 하루라도 겹치는 것을 시작일 순으로 준다.
   * canEdit은 내가 작성자이거나 그 그룹의 그룹장·관리자이면 true.
   */
  @Get('mine')
  mine(
    @CurrentUserId() userId: string,
    @Query() q: ScheduleRangeQuery,
  ): Promise<GroupSchedule[]> {
    return this.schedules.mine(userId, q.from, q.to);
  }

  /**
   * 그룹 일정 삭제
   *
   * @remarks 그 그룹 멤버이면서 작성자나 그룹장·관리자만 지울 수 있다. 이미 지운 일정이면 아무 일도 하지 않는다.
   * @throws {404} schedule_not_found: 일정이 없거나 지울 권한이 없음
   */
  @Delete(':scheduleId')
  delete(
    @CurrentUserId() userId: string,
    @Param('scheduleId', ParseIntPipe) scheduleId: number,
  ) {
    return this.schedules.delete(userId, scheduleId);
  }
}
