import { Devotion, DevotionType, NewDevotion } from './devotion.entity';

export abstract class DevotionRepository {
  /** 내 type 기록을 id 내림차순으로 limit개 (beforeId보다 앞의 것부터)와 그 type의 전체 개수 */
  abstract list(
    userId: string,
    type: DevotionType,
    { beforeId, limit }: { beforeId?: number; limit: number },
  ): Promise<{ total: number; items: Devotion[] }>;

  /**
   * clientId 한 편을 저장한다. 없으면 만들고, 있으면 글을 통째로 바꾼다 (보내지 않은 칸은 비운다).
   * 같은 clientId가 다른 type이면 바꾸지 않고 false
   */
  abstract upsert(userId: string, devotion: NewDevotion): Promise<boolean>;
}
