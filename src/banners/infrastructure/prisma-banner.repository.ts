import { Injectable } from '@nestjs/common';
import { MemoryCache, MINUTE } from '../../common/memory-cache';
import { PrismaService } from '../../prisma/prisma.service';
import { BannerRepository } from '../domain/banner.repository';

const cache = new MemoryCache();

@Injectable()
export class PrismaBannerRepository extends BannerRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async findActive(now: Date) {
    // 아직 안 끝난 배너를 5분 캐시하고, 노출 기간은 요청마다 다시 거른다 (시작·종료 시각은 정확히 지켜진다)
    const rows = await cache.wrap('not-ended', 5 * MINUTE, () =>
      this.db.banners.findMany({
        where: { ends_at: { gt: new Date() } },
        orderBy: { sort_order: 'asc' },
        select: {
          image_url: true,
          link_url: true,
          starts_at: true,
          ends_at: true,
        },
      }),
    );
    return rows
      .filter((r) => r.starts_at <= now && now < r.ends_at)
      .map((r) => ({ imageUrl: r.image_url, linkUrl: r.link_url }));
  }
}
