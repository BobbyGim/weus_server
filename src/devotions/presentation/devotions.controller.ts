import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { clampLimit, decodeCursor, toPage } from '../../common/pagination';
import {
  DevotionPage,
  DevotionType,
  PbsThisWeek,
  QtToday,
} from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';
import { CreatedId } from '../../groups/domain/group.entity';
import { DevotionService } from '../application/devotion.service';
import { CursorQuery } from '../../groups/presentation/group.dto';
import { CreateDevotionDto, DevotionListQuery } from './devotion.dto';

@ApiTags('devotions')
@Controller('me/devotions')
@Authenticated()
export class DevotionsController {
  constructor(
    private readonly devotions: DevotionRepository,
    private readonly service: DevotionService,
  ) {}

  /**
   * 내 QT·PBS 목록
   *
   * @remarks `type`(qt·pbs)으로 거른 내 기록을 최신 순(처음 만든 순서)으로, 무한 스크롤.
   */
  @Get()
  list(
    @CurrentUserId() userId: string,
    @Query() { type, cursor, limit }: DevotionListQuery,
  ): Promise<DevotionPage> {
    return this.page(userId, type, { cursor, limit }, false);
  }

  /**
   * 내 QT 기록
   *
   * @remarks 저장 버튼까지 누른 QT만 최신 순(처음 만든 순서)으로, 무한 스크롤. 작성 중인 글은 빠진다.
   * 항목의 `id`로 GET /devotions/:id 를 부르면 상세가 열린다.
   */
  @Get('qt/history')
  qtHistory(
    @CurrentUserId() userId: string,
    @Query() query: CursorQuery,
  ): Promise<DevotionPage> {
    return this.page(userId, 'qt', query, true);
  }

  /**
   * 내 PBS 기록
   *
   * @remarks 저장 버튼까지 누른 PBS만 최신 순(처음 만든 순서)으로, 무한 스크롤. 작성 중인 글은 빠진다.
   * 항목의 `id`로 GET /devotions/:id 를 부르면 상세가 열린다.
   */
  @Get('pbs/history')
  pbsHistory(
    @CurrentUserId() userId: string,
    @Query() query: CursorQuery,
  ): Promise<DevotionPage> {
    return this.page(userId, 'pbs', query, true);
  }

  /**
   * 이번 주 PBS 했는지
   *
   * @remarks 오늘(한국 날짜)이 드는 PBS 주에 저장 버튼까지 누른 PBS가 있으면 `done: true`.
   * 주는 관리자가 정한 PBS 기간(GET /pbs/week 와 같은 기간)이고, 정한 기간이 없으면 일요일~토요일이다.
   * 그 주의 시작일·마지막 날도 함께 준다. 했으면 그 글 전체를 `devotion`에 담는다 (`devotion.id`로 GET /devotions/:id 상세).
   */
  @Get('pbs/this-week')
  pbsThisWeek(@CurrentUserId() userId: string): Promise<PbsThisWeek> {
    const today = new Date().toLocaleDateString('sv-SE', {
      timeZone: 'Asia/Seoul',
    });
    return this.devotions.pbsWeekOf(userId, today);
  }

  private async page(
    userId: string,
    type: DevotionType,
    { cursor, limit }: CursorQuery,
    completedOnly: boolean,
  ): Promise<DevotionPage> {
    const before = decodeCursor(cursor, ['id']);
    const size = clampLimit(limit);
    const { total, items } = await this.devotions.list(userId, type, {
      beforeId: before?.id,
      limit: size + 1,
      completedOnly,
    });
    return { ...toPage(items, size, (d) => ({ id: d.id })), total };
  }

  /**
   * 오늘 QT 했는지
   *
   * @remarks 오늘(한국 날짜, 자정 기준) 저장 버튼까지 누른 QT가 있으면 `done: true`.
   * 자동 저장만 된 작성 중인 글은 치지 않는다. 어제 쓰기 시작해 오늘 저장했으면 오늘 한 것으로 본다.
   * 했으면 그 글 전체를 `devotion`에 담는다 (`devotion.id`로 GET /devotions/:id 상세).
   */
  @Get('qt/today')
  async qtToday(@CurrentUserId() userId: string): Promise<QtToday> {
    const today = new Date().toLocaleDateString('sv-SE', {
      timeZone: 'Asia/Seoul',
    });
    const devotion = await this.devotions.completedOn(userId, 'qt', today);
    return { done: devotion !== null, devotion };
  }

  /**
   * QT·PBS 만들기
   *
   * @remarks 작성 화면을 연 뒤 처음 저장(자동 저장 포함)할 때 한 번 부르고, 받은 `id`로 그 뒤부터는 PATCH /devotions/:id 로 고친다.
   * 같은 `clientId`로 다시 부르면(재시도) 새로 만들지 않고 처음 만든 `id`를 준다.
   * QT는 5단계 중 `prayerSeconds`(기도한 초)·`observation`(관찰)·`meditation`(묵상)·`application`(적용)을 쓰고 읽기는 `passage` 본문이다. PBS는 7개 항목 `paragraphs`(문단 나누기)·`summary`(한 줄 요약)·`belief`(믿어야 할 것)·`praise`(감사 찬양)·`repentance`(회개)·`petition`(간구)·`action`(즉시 취해야 할 것)을 쓴다 (비워도 된다).
   * `visibility`를 비우면 본인만 본다.
   */
  @Post()
  async create(
    @CurrentUserId() userId: string,
    @Body() body: CreateDevotionDto,
  ): Promise<CreatedId> {
    return { id: await this.service.create(userId, body) };
  }
}
