import { Injectable } from '@nestjs/common';
import { createOnce } from '../../common/idempotency';
import { DevotionError } from '../domain/devotion-error';
import {
  DevotionDetail,
  DevotionPatch,
  NewDevotion,
} from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';

@Injectable()
export class DevotionService {
  constructor(private readonly devotions: DevotionRepository) {}

  /** 같은 clientId로 다시 부르면(재시도) 처음 만든 id를 그대로 준다 */
  create(userId: string, input: NewDevotion): Promise<number> {
    return createOnce({
      find: () => this.devotions.findIdByClientId(userId, input.clientId),
      insert: () => this.devotions.insert(userId, input),
    });
  }

  /** 볼 수 없는 글(없음·공개 범위 밖)은 없는 것처럼 404 */
  async detail(id: number, viewerId: string): Promise<DevotionDetail> {
    const devotion = await this.devotions.findVisible(id, viewerId);
    if (!devotion) throw new DevotionError('devotion_not_found');
    return devotion;
  }

  /** 내가 쓴 글만. 볼 수는 있지만 남의 글이면 403 */
  async update(id: number, userId: string, patch: DevotionPatch) {
    const devotion = await this.detail(id, userId);
    if (!devotion.isMine) throw new DevotionError('not_devotion_author');
    await this.devotions.update(id, patch);
  }

  /** 내가 쓴 글만. 지운 글은 없는 글처럼 404 */
  async remove(id: number, userId: string) {
    const devotion = await this.detail(id, userId);
    if (!devotion.isMine) throw new DevotionError('not_devotion_author');
    await this.devotions.softDelete(id);
  }
}
