/** 관리자가 정한 기간의 PBS 본문 */
export class PbsWeek {
  /** id */
  id: number;
  /**
   * 시작일 (포함)
   * @example "2026-12-20"
   */
  startDate: string;
  /**
   * 종료일 (포함)
   * @example "2026-12-26"
   */
  endDate: string;
  /** 권 id (GET /bible/books/:bookId/chapters/:chapter 에 쓴다) */
  bookId: number;
  /** @example "창세기" */
  bookName: string;
  /** 시작 장 */
  startChapter: number;
  /** 시작 절 */
  startVerse: number;
  /** 끝 장 */
  endChapter: number;
  /** 끝 절 */
  endVerse: number;
  /**
   * 표시용 본문. PBS 저장 때 passage에 그대로 넣는다
   * @example "창세기 1:1-31"
   */
  passage: string;
}

/** PBS 본문 한 페이지 (시작일 오래된 순) */
export class PbsWeekPage {
  /** 이번 페이지 */
  items: PbsWeek[];
  /** 전체 개수 */
  total: number;
  /**
   * 다음 요청의 cursor. 끝이면 null
   * @example "eyJkYXkiOjIwODA3fQ"
   */
  nextCursor: string | null;
  /** 더 불러올 것이 없으면 true */
  isLastPage: boolean;
}

/** "창세기 1:1-31", 장을 넘으면 "창세기 1:1-2:3", 한 절이면 "창세기 1:1" */
export function formatPassage(
  w: Pick<
    PbsWeek,
    'bookName' | 'startChapter' | 'startVerse' | 'endChapter' | 'endVerse'
  >,
): string {
  const start = `${w.bookName} ${w.startChapter}:${w.startVerse}`;
  if (w.startChapter !== w.endChapter) {
    return `${start}-${w.endChapter}:${w.endVerse}`;
  }
  return w.startVerse === w.endVerse ? start : `${start}-${w.endVerse}`;
}

// ── 레포지토리 입력 ──

/** 관리자가 등록·수정할 때 보내는 기간과 본문 */
export type PbsWeekInput = Omit<PbsWeek, 'id' | 'bookName' | 'passage'>;
