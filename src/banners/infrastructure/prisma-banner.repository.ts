import { Injectable } from '@nestjs/common';
import { MemoryCache, MINUTE } from '../../common/memory-cache';
import { isRecordNotFound, pgErrorOf } from '../../prisma/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { BannerError } from '../domain/banner-error';
import { BannerInput } from '../domain/banner.entity';
import { BannerRepository } from '../domain/banner.repository';

const cache = new MemoryCache();
const KEY = 'not-ended';

@Injectable()
export class PrismaBannerRepository extends BannerRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async findActive(now: Date) {
    // 아직 안 끝난 배너를 5분 캐시하고, 노출 기간은 요청마다 다시 거른다 (시작·종료 시각은 정확히 지켜진다)
    const rows = await cache.wrap(KEY, 5 * MINUTE, () =>
      this.db.banners.findMany({
        where: { deleted_at: null, ends_at: { gt: new Date() } },
        orderBy: [
          { sort_order: 'asc' },
          { created_at: 'desc' },
          { id: 'desc' },
        ],
        select: {
          image_url: true,
          link_url: true,
          starts_at: true,
          ends_at: true,
          sort_order: true,
        },
      }),
    );
    return rows
      .filter((r) => r.starts_at <= now && now < r.ends_at)
      .map((r) => ({
        imageUrl: r.image_url,
        linkUrl: r.link_url,
        sortOrder: r.sort_order,
      }));
  }

  async create(input: BannerInput) {
    try {
      const { id } = await this.db.banners.create({
        data: {
          ...toColumns(input),
          image_url: input.imageUrl,
          starts_at: input.startsAt,
          ends_at: input.endsAt,
        },
        select: { id: true },
      });
      cache.delete(KEY);
      return Number(id);
    } catch (e) {
      throw toBannerError(e);
    }
  }

  async update(id: number, input: Partial<BannerInput>) {
    try {
      await this.db.banners.update({ where: { id }, data: toColumns(input) });
      cache.delete(KEY);
    } catch (e) {
      if (isRecordNotFound(e)) throw new BannerError('banner_not_found');
      throw toBannerError(e);
    }
  }

  async softDelete(id: number) {
    const found = await this.db.banners.findUnique({
      where: { id },
      select: { deleted_at: true },
    });
    if (!found) throw new BannerError('banner_not_found');
    if (found.deleted_at) return;
    await this.db.banners.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
    cache.delete(KEY);
  }
}

/** 빠진 칸은 undefined라 Prisma가 건드리지 않는다 (create에서는 DB 기본값) */
const toColumns = (b: Partial<BannerInput>) => ({
  image_url: b.imageUrl,
  link_url: b.linkUrl,
  starts_at: b.startsAt,
  ends_at: b.endsAt,
  sort_order: b.sortOrder,
  deleted_at: b.deletedAt,
});

function toBannerError(e: unknown) {
  if (pgErrorOf(e)?.constraint === 'banners_period_check')
    return new BannerError('banner_invalid_period');
  return e;
}
