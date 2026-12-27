import {
  Devotion,
  DevotionDetail,
  DevotionPatch,
  DevotionType,
  NewDevotion,
  PbsThisWeek,
} from './devotion.entity';

export abstract class DevotionRepository {
  /**
   * 내 type 기록을 id 내림차순으로 limit개 (beforeId보다 앞의 것부터)와 그 조건의 전체 개수.
   * completedOnly면 저장 버튼까지 누른 글만
   */
  abstract list(
    userId: string,
    type: DevotionType,
    opts: { beforeId?: number; limit: number; completedOnly?: boolean },
  ): Promise<{ total: number; items: Devotion[] }>;

  /**
   * date(YYYY-MM-DD, 한국 날짜)가 드는 PBS 주(관리자가 정한 기간, 없으면 일~토)와
   * 그 기간에 저장 버튼을 누른 PBS가 있는지 (있으면 가장 최근 것)
   */
  abstract pbsWeekOf(userId: string, date: string): Promise<PbsThisWeek>;

  /** date(YYYY-MM-DD, 한국 날짜)에 저장 버튼을 누른(completed) type 글 중 가장 최근 것. 없으면 null */
  abstract completedOn(
    userId: string,
    type: DevotionType,
    date: string,
  ): Promise<Devotion | null>;

  /** 같은 clientId로 이미 만든 내 글의 id */
  abstract findIdByClientId(
    userId: string,
    clientId: string,
  ): Promise<number | null>;

  /** 새 id. 같은 clientId가 이미 있으면(동시 요청) null */
  abstract insert(
    userId: string,
    devotion: NewDevotion,
  ): Promise<number | null>;

  /** viewer가 볼 수 있는 글이면 상세, 아니면(없음·공개 범위 밖) null */
  abstract findVisible(
    id: number,
    viewerId: string,
  ): Promise<DevotionDetail | null>;

  abstract update(id: number, patch: DevotionPatch): Promise<void>;

  /** deleted_at을 적는다. 지운 글은 목록·상세·오늘/이번 주 기록 어디에도 나오지 않는다 */
  abstract softDelete(id: number): Promise<void>;
}
