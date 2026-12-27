import { BannerInput, HomeBanner } from './banner.entity';

export abstract class BannerRepository {
  /** 지금 노출 기간인 배너, sort_order 작은 순 → 같으면 최근 생성 순 */
  abstract findActive(now: Date): Promise<HomeBanner[]>;

  /** 새 id. 종료가 시작보다 앞이면 banner_invalid_period */
  abstract create(input: BannerInput): Promise<number>;

  /** 보낸 칸만 바꾼다 (지운 배너도, deletedAt: null이면 삭제 취소). 없으면 banner_not_found, 나머지는 create와 같다 */
  abstract update(id: number, input: Partial<BannerInput>): Promise<void>;

  /** deleted_at을 적는다 (이미 지웠으면 처음 지운 시각 그대로). 없으면 banner_not_found */
  abstract softDelete(id: number): Promise<void>;
}
