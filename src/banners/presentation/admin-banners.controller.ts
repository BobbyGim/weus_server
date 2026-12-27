import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../admins/admin.guard';
import { CreatedId } from '../../groups/domain/group.entity';
import { BannerRepository } from '../domain/banner.repository';
import { BannerErrorFilter } from './banner-error.filter';
import { CreateBannerDto, UpdateBannerDto } from './banner.dto';

/** 관리자(admins 테이블)만 */
@ApiTags('admin')
@Controller('admin/banners')
@AdminOnly()
@UseFilters(BannerErrorFilter)
export class AdminBannersController {
  constructor(private readonly banners: BannerRepository) {}

  /**
   * 홈 배너 등록
   *
   * @remarks sortOrder를 비우면 9. 홈에는 sortOrder 작은 순, 같으면 최근 생성 순으로 나온다.
   * @throws {403} not_admin: 관리자가 아님
   * @throws {400} banner_invalid_period: 노출 종료가 시작보다 앞이거나 같음
   */
  @Post()
  async create(@Body() body: CreateBannerDto): Promise<CreatedId> {
    return {
      id: await this.banners.create({ ...body, linkUrl: body.linkUrl ?? null }),
    };
  }

  /**
   * 홈 배너 수정
   *
   * @remarks 보낸 칸만 바꾼다 (sortOrder 포함). linkUrl에 null을 보내면 누를 수 없는 배너가 된다.
   * 지운 배너도 고칠 수 있고, deletedAt에 null을 보내면 삭제가 취소돼 다시 홈에 나온다.
   * @throws {403} not_admin: 관리자가 아님
   * @throws {404} banner_not_found: 없는 id
   * @throws {400} banner_invalid_period: 노출 종료가 시작보다 앞이거나 같음
   */
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateBannerDto,
  ): Promise<null> {
    await this.banners.update(id, body);
    return null;
  }

  /**
   * 홈 배너 삭제
   *
   * @remarks 행은 남기고 deletedAt만 적는다 (홈에서 바로 빠진다). 이미 지운 배너면 그대로 둔다.
   * 되돌리려면 PATCH로 deletedAt: null을 보낸다.
   * @throws {403} not_admin: 관리자가 아님
   * @throws {404} banner_not_found: 없는 id
   */
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<null> {
    await this.banners.softDelete(id);
    return null;
  }
}
