import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { DevotionService } from '../application/devotion.service';
import { DevotionDetail } from '../domain/devotion.entity';
import { DevotionErrorFilter } from './devotion-error.filter';
import { UpdateDevotionDto } from './devotion.dto';

/** 글 한 편 (내 글 + 공개 범위 안의 남의 글) */
@ApiTags('devotions')
@Controller('devotions')
@Authenticated()
@UseFilters(DevotionErrorFilter)
export class DevotionDetailController {
  constructor(private readonly service: DevotionService) {}

  /**
   * QT·PBS 상세
   *
   * @remarks 내 글은 언제나 볼 수 있다. 남의 글은 다 쓴(저장 버튼) 글이면서 공개 범위 안일 때만 보인다:
   * public은 로그인한 모든 회원, group은 지금 같은 그룹에 함께 있는 멤버, private은 본인만.
   * `isMine`이 true일 때만 수정(PATCH)할 수 있다.
   * @throws {404} devotion_not_found: 없는 글 / 볼 수 없는 글 (공개 범위 밖, 작성 중인 남의 글)
   */
  @Get(':id')
  detail(
    @CurrentUserId() userId: string,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<DevotionDetail> {
    return this.service.detail(id, userId);
  }

  /**
   * QT·PBS 수정 (자동 저장 포함)
   *
   * @remarks 내 글만. 바꿀 칸만 보낸다 (보내지 않은 칸은 그대로, null은 비운다). type은 바꿀 수 없다.
   * 앱은 쓰는 동안 몇 초마다(바뀐 게 있을 때만) 부르고, 저장 버튼을 누를 때 `completed: true`로 한 번 더 부른다.
   * 공개 범위(`visibility`)도 여기서 바꾼다.
   * @throws {403} not_devotion_author: 볼 수는 있지만 남의 글
   * @throws {404} devotion_not_found: 없는 글 / 볼 수 없는 글
   */
  @Patch(':id')
  async update(
    @CurrentUserId() userId: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateDevotionDto,
  ): Promise<null> {
    await this.service.update(id, userId, body);
    return null;
  }

  /**
   * QT·PBS 삭제
   *
   * @remarks 내 글만. 행은 남기고 지운 시각(deleted_at)만 적는다. 지운 글은 목록·상세·오늘 QT·이번 주 PBS 어디에도 나오지 않는다.
   * @throws {403} not_devotion_author: 볼 수는 있지만 남의 글
   * @throws {404} devotion_not_found: 없는 글 / 볼 수 없는 글 / 이미 지운 글
   */
  @Delete(':id')
  async remove(
    @CurrentUserId() userId: string,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<null> {
    await this.service.remove(id, userId);
    return null;
  }
}
