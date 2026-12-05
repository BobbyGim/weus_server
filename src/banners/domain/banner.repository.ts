import { HomeBanner } from './banner.entity';

export abstract class BannerRepository {
  /** 지금 노출 기간인 배너, sort_order 순 */
  abstract findActive(now: Date): Promise<HomeBanner[]>;
}
