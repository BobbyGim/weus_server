import {
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { clampLimit, decodeCursor, toPage } from '../../common/pagination';
import { DevotionPage } from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';
import {
  DevotionListQuery,
  DevotionPathParams,
  SaveDevotionDto,
} from './devotion.dto';

@ApiTags('devotions')
@Controller('me/devotions')
@Authenticated()
export class DevotionsController {
  constructor(private readonly devotions: DevotionRepository) {}

  /**
   * 내 QT·PBS 목록
   *
   * @remarks `type`(qt·pbs)으로 거른 내 기록을 최신 순(처음 만든 순서)으로, 무한 스크롤.
   */
  @Get()
  async list(
    @CurrentUserId() userId: string,
    @Query() { type, cursor, limit }: DevotionListQuery,
  ): Promise<DevotionPage> {
    const before = decodeCursor(cursor, ['id']);
    const size = clampLimit(limit);
    const { total, items } = await this.devotions.list(userId, type, {
      beforeId: before?.id,
      limit: size + 1,
    });
    return { ...toPage(items, size, (d) => ({ id: d.id })), total };
  }

  /**
   * QT·PBS 저장 (자동 저장 포함)
   *
   * @remarks 앱이 작성 화면마다 만든 `clientId`로 글 전체를 덮어쓴다. 처음 부르면 기록이 생긴다.
   * 앱은 쓰는 동안 몇 초마다(바뀐 게 있을 때만) 부르고, 저장 버튼을 누를 때 `completed: true`로 한 번 더 부른다.
   * 목록의 `completed`가 false면 아직 작성 중(자동 저장만 된 글)이다.
   * QT는 `meditation`·`application`, PBS는 `observation`·`interpretation`·`application`을 쓴다 (비워도 된다).
   * @throws {409} devotion_type_mismatch: 같은 clientId가 다른 type(QT↔PBS)으로 이미 있음
   */
  @Put(':clientId')
  async save(
    @CurrentUserId() userId: string,
    @Param() { clientId }: DevotionPathParams,
    @Body() body: SaveDevotionDto,
  ): Promise<null> {
    const saved = await this.devotions.upsert(userId, { ...body, clientId });
    if (!saved) {
      throw new ConflictException({
        code: 'devotion_type_mismatch',
        message: '다른 종류의 글이에요',
      });
    }
    return null;
  }
}
