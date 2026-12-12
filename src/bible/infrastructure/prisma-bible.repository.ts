import { Injectable } from '@nestjs/common';
import { MemoryCache } from '../../common/memory-cache';
import { PrismaService } from '../../prisma/prisma.service';
import { BibleBook } from '../domain/bible.entity';
import { BibleRepository } from '../domain/bible.repository';

// 본문은 바뀌지 않아 만료 없이 들고 있는다 (서버를 다시 켜면 새로 읽는다).
// 키는 책 목록 1개 + 장 1,189개가 최대라 다 차도 약 7MB
const cache = new MemoryCache();
const FOREVER = Infinity;

@Injectable()
export class PrismaBibleRepository extends BibleRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  books() {
    return cache.wrap(
      'books',
      FOREVER,
      () =>
        this.db.$queryRaw<BibleBook[]>`
        select b.id::int, b.code, b.name,
               count(*)::int as "chapterCount",
               array_agg(c.n order by c.chapter) as "verseCounts"
        from bible_books b
        join (select book_id, chapter, count(*)::int n
              from bible_verses group by book_id, chapter) c on c.book_id = b.id
        group by b.id
        order by b.id`,
    );
  }

  chapter(bookId: number, chapter: number) {
    return cache.wrap(`chapter:${bookId}:${chapter}`, FOREVER, async () => {
      const [book, sections] = await Promise.all([
        this.db.bible_books.findUnique({
          where: { id: bookId },
          select: {
            name: true,
            bible_verses: {
              where: { chapter },
              orderBy: { verse: 'asc' },
              select: { verse: true, text: true },
            },
          },
        }),
        this.db.bible_sections.findMany({
          where: { book_id: bookId, chapter },
          orderBy: { id: 'asc' },
          select: { verse: true, level: true, title: true },
        }),
      ]);
      if (!book?.bible_verses.length) return null;
      return {
        bookId,
        bookName: book.name,
        chapter,
        verses: book.bible_verses,
        sections,
      };
    });
  }
}
