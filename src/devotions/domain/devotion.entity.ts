export type DevotionType = 'qt' | 'pbs';

/** 공개 범위: private(본인만), group(같은 그룹 멤버), public(로그인한 모든 회원) */
export type DevotionVisibility = 'private' | 'group' | 'public';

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
  /**
   * QT 1: 기도한 시간, 일시정지를 뺀 누적 초 (기도 타이머와 같은 방식). 안 했으면 null
   * @example 300
   */
  prayerSeconds: number | null;
  /** QT 3: 관찰 (2 읽기는 passage 본문을 읽는 단계) */
  observation: string | null;
  /** QT 4: 묵상 */
  meditation: string | null;
  /** QT 5: 적용 */
  application: string | null;
  /** PBS 1: 문단 나누기 */
  paragraphs: string | null;
  /** PBS 2: 한 줄 요약 */
  summary: string | null;
  /** PBS 3: 믿어야 할 것 */
  belief: string | null;
  /** PBS 4: 감사 찬양 */
  praise: string | null;
  /** PBS 5: 회개 */
  repentance: string | null;
  /** PBS 6: 간구 */
  petition: string | null;
  /** PBS 7: 즉시 취해야 할 것 */
  action: string | null;
  /** 저장 버튼을 눌러 다 쓴 글이면 true, 자동 저장만 된 작성 중인 글이면 false */
  completed: boolean;
  /**
   * 처음 저장 버튼을 누른 시각 (한 날·한 주에 했는지의 기준). 작성 중이면 null
   * @example "2026-12-21T03:10:00.000Z"
   */
  completedAt: Date | null;
  /**
   * 공개 범위: private(본인만), group(같은 그룹 멤버), public(전체)
   * @example "private"
   */
  visibility: DevotionVisibility;
  /**
   * 쓴 시각
   * @example "2026-12-21T03:07:35.938Z"
   */
  createdAt: Date;
  /**
   * 마지막으로 고친 시각 (자동 저장 포함)
   * @example "2026-12-21T03:10:00.000Z"
   */
  updatedAt: Date;
}

/** QT·PBS 상세 */
export class DevotionDetail extends Devotion {
  /** 작성자 이름. 프로필이 없으면 null */
  authorName: string | null;
  /** 내가 쓴 글인지. true일 때만 수정할 수 있다 */
  isMine: boolean;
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

/** 오늘 QT를 했는지 */
export class QtToday {
  /**
   * 오늘(한국 날짜) 저장 버튼까지 누른 QT가 있으면 true. 자동 저장만 된 작성 중인 글은 치지 않는다
   * @example true
   */
  done: boolean;
  /** 그 글 전체 (`devotion.id`로 GET /devotions/:id 상세를 연다). 여러 편이면 가장 최근에 저장한 글. 안 했으면 null */
  devotion: Devotion | null;
}

/** 이번 주 PBS를 했는지 */
export class PbsThisWeek {
  /** 이번 주 기간에 저장 버튼까지 누른 PBS가 있으면 true */
  done: boolean;
  /** 그 글 전체 (`devotion.id`로 GET /devotions/:id 상세를 연다). 여러 편이면 가장 최근에 저장한 글. 안 했으면 null */
  devotion: Devotion | null;
  /**
   * 주 시작일 (관리자가 정한 PBS 기간, 없으면 그 주 일요일)
   * @example "2026-12-20"
   */
  startDate: string;
  /**
   * 주 마지막 날 (관리자가 정한 PBS 기간, 없으면 그 주 토요일)
   * @example "2026-12-26"
   */
  endDate: string;
}

// ── 레포지토리 입력 ──

export interface NewDevotion {
  clientId: string;
  type: DevotionType;
  passage: string;
  prayerSeconds?: number | null;
  observation?: string | null;
  meditation?: string | null;
  application?: string | null;
  paragraphs?: string | null;
  summary?: string | null;
  belief?: string | null;
  praise?: string | null;
  repentance?: string | null;
  petition?: string | null;
  action?: string | null;
  completed?: boolean;
  visibility?: DevotionVisibility;
}

/** 수정할 칸만. undefined는 그대로, null은 비운다 */
export interface DevotionPatch {
  passage?: string;
  prayerSeconds?: number | null;
  observation?: string | null;
  meditation?: string | null;
  application?: string | null;
  paragraphs?: string | null;
  summary?: string | null;
  belief?: string | null;
  praise?: string | null;
  repentance?: string | null;
  petition?: string | null;
  action?: string | null;
  /** true면 다 쓴 글로 표시 (처음 true가 된 시각을 남긴다) */
  completed?: boolean;
  visibility?: DevotionVisibility;
}
