import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Patch,
  Query,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../admins/admin.guard';
import { clampLimit, decodeCursor, toPage } from '../../common/pagination';
import { CreatedId } from '../../groups/domain/group.entity';
import { CursorQuery } from '../../groups/presentation/group.dto';
import { PbsWeekPage } from '../domain/pbs-week.entity';
import { PbsWeekRepository } from '../domain/pbs-week.repository';
import { PbsWeekErrorFilter } from './pbs-week-error.filter';
import { SavePbsWeekDto } from './pbs-week.dto';

const DAY_MS = 86_400_000;

/** 관리자(admins 테이블)만 */
@ApiTags('admin')
@Controller('admin/pbs-weeks')
@AdminOnly()
@UseFilters(PbsWeekErrorFilter)
export class AdminPbsWeeksController {
  constructor(private readonly weeks: PbsWeekRepository) {}

  /**
   * PBS 본문 전체 목록
   *
   * @remarks 지난 것·이번 주·앞으로 정해 둔 것 모두, 시작일 오래된 순(날짜 순)으로 무한 스크롤.
   * 캐시하지 않아 넣거나 고친 것이 바로 보인다.
   * @throws {403} not_admin: 관리자가 아님
   */
  @Get()
  async list(@Query() { cursor, limit }: CursorQuery): Promise<PbsWeekPage> {
    // 커서는 정수만 받아서 시작일을 1970-01-01부터 며칠째인지로 담는다
    const after = decodeCursor(cursor, ['day']);
    const size = clampLimit(limit);
    const { total, items } = await this.weeks.list({
      after: after && new Date(after.day * DAY_MS).toISOString().slice(0, 10),
      limit: size + 1,
    });
    return {
      ...toPage(items, size, (w) => ({
        day: Date.parse(w.startDate) / DAY_MS,
      })),
      total,
    };
  }

  /**
   * PBS 본문 등록
   *
   * @remarks 기간(시작일~종료일, 둘 다 포함)과 본문 범위를 정한다. 다른 본문과 기간이 겹치면 안 된다.
   * @throws {403} not_admin: 관리자가 아님
   * @throws {409} pbs_period_overlap: 다른 본문과 기간이 겹침
   * @throws {400} pbs_invalid_passage: 성경에 없는 권·장·절 / pbs_invalid_range: 종료일이 시작일보다, 또는 끝 절이 시작 절보다 앞
   */
  @Post()
  async create(@Body() body: SavePbsWeekDto): Promise<CreatedId> {
    return { id: await this.weeks.create(body) };
  }

  /**
   * PBS 본문 수정
   *
   * @remarks 기간과 본문 범위를 보낸 값으로 통째로 바꾼다. 바꾸지 않는 칸도 모두 보낸다 (기간·절 범위를 함께 검사한다).
   * @throws {403} not_admin: 관리자가 아님
   * @throws {404} pbs_week_not_found: 없는 id
   * @throws {409} pbs_period_overlap: 다른 본문과 기간이 겹침
   * @throws {400} pbs_invalid_passage: 성경에 없는 권·장·절 / pbs_invalid_range: 종료일이 시작일보다, 또는 끝 절이 시작 절보다 앞
   */
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SavePbsWeekDto,
  ): Promise<null> {
    await this.weeks.update(id, body);
    return null;
  }
}
