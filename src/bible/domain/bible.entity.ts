/** 성경 한 권 */
export class BibleBook {
  /**
   * 1 창세기 … 39 말라기(구약), 40 마태복음 … 66 요한계시록(신약)
   * @example 1
   */
  id: number;
  /**
   * 책 약어
   * @example "GEN"
   */
  code: string;
  /**
   * 책 이름
   * @example "창세기"
   */
  name: string;
  /**
   * 장 개수 (마지막 장 번호)
   * @example 50
   */
  chapterCount: number;
  /**
   * 장마다 절 개수 (그 장의 마지막 절 번호). `verseCounts[0]`이 1장, 길이는 `chapterCount`와 같다
   * @example [31, 25, 24]
   */
  verseCounts: number[];
}

/** 구약·신약으로 나눈 책 목록 */
export class BibleBooks {
  /** 구약 39권, 창세기부터 순서대로 */
  oldTestament: BibleBook[];
  /** 신약 27권, 마태복음부터 순서대로 */
  newTestament: BibleBook[];
}

/** 절 하나 */
export class BibleVerse {
  /** @example 1 */
  verse: number;
  /** @example "태초에 하나님이 천지를 창조하시니라" */
  text: string;
}

/** 단락 소제목. `verse` 절 바로 위에 붙인다 */
export class BibleSection {
  /** 이 소제목이 시작하는 절 @example 20 */
  verse: number;
  /**
   * 1 큰 단락, 2 그 안의 작은 단락 (창세기 1장 "첫째 날" 등)
   * @example 1
   */
  level: number;
  /** @example "아담과 하와가 쫓겨나다" */
  title: string;
}

/** 장 하나의 본문 */
export class BibleChapter {
  /** @example 1 */
  bookId: number;
  /** @example "창세기" */
  bookName: string;
  /** @example 1 */
  chapter: number;
  /** 1절부터 순서대로 */
  verses: BibleVerse[];
  /** 이 장의 단락 소제목, 절 순서대로. 같은 절에 여럿이면 배열 순서대로 위에서 아래로 */
  sections: BibleSection[];
}
