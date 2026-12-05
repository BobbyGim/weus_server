import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CacheFor } from '../../common/cache-control';
import { SharedSchedule } from '../domain/schedule.entity';
import { ScheduleRepository } from '../domain/schedule.repository';

/** RLS 'anyone can read schedules'와 같이 로그인 없이 읽는다 */
@ApiTags('schedules')
@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedules: ScheduleRepository) {}

  /**
   * 앱 공동일정 목록
   *
   * @remarks 관리자가 넣는 앱 전체 일정(교회 행사 등)을 시작일 순으로 모두 준다. 로그인하지 않아도 볼 수 있다.
   * 서버가 1분 캐시해서, 관리자가 일정을 바꾸면 최대 1분 늦게 반영된다.
   * 응답에 Cache-Control: public, max-age=60 이 붙는다 (로그인과 상관없이 같은 응답이라 CDN도 저장할 수 있다).
   */
  @Get()
  @CacheFor(60, 'public')
  shared(): Promise<SharedSchedule[]> {
    return this.schedules.findShared();
  }
}
