import { BibleBook, BibleChapter } from './bible.entity';

export abstract class BibleRepository {
  /** 66권, id 순 */
  abstract books(): Promise<BibleBook[]>;
  /** 없는 장이면 null */
  abstract chapter(
    bookId: number,
    chapter: number,
  ): Promise<BibleChapter | null>;
}
