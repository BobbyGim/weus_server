export type DevotionType = 'qt' | 'pbs';

/** QT·PBS 한 편. 쓰지 않은 칸은 null */
export class Devotion {
  /** id */
  id: number;
  /**
   * qt 또는 pbs
   * @example "pbs"
   */
  type: DevotionType;
  /**
   * 본문 (성경 구절)
   * @example "로마서 8:1-11"
   */
  passage: string;
  /** QT: 묵상 */
  meditation: string | null;
  /** PBS: 관찰 */
  observation: string | null;
  /** PBS: 해석 */
  interpretation: string | null;
  /** QT·PBS: 적용 */
  application: string | null;
  /** 저장 버튼을 눌러 다 쓴 글이면 true, 자동 저장만 된 작성 중인 글이면 false */
  completed: boolean;
  /**
   * 쓴 시각
   * @example "2026-12-21T03:07:35.938Z"
   */
  createdAt: Date;
}

/** 내 QT·PBS 한 페이지 (최신 순) */
export class DevotionPage {
  /** 이번 페이지 */
  items: Devotion[];
  /** 그 type의 전체 개수 */
  total: number;
  /**
   * 다음 요청의 cursor. 끝이면 null
   * @example "eyJpZCI6MTJ9"
   */
  nextCursor: string | null;
  /** 더 불러올 것이 없으면 true */
  isLastPage: boolean;
}

// ── 레포지토리 입력 ──

export interface NewDevotion {
  clientId: string;
  type: DevotionType;
  passage: string;
  meditation?: string | null;
  observation?: string | null;
  interpretation?: string | null;
  application?: string | null;
  completed?: boolean;
}
