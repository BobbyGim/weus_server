import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import {
  isForeignKeyViolation,
  isRecordNotFound,
  pgErrorOf,
} from '../../prisma/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { PbsWeekError } from '../domain/pbs-week-error';
import {
  formatPassage,
  PbsWeek,
  PbsWeekInput,
} from '../domain/pbs-week.entity';
import { PbsWeekRepository } from '../domain/pbs-week.repository';

type Row = Omit<PbsWeek, 'passage'>;

const COLUMNS = Prisma.sql`
  p.id::int, p.start_date::text as "startDate", p.end_date::text as "endDate",
  p.book_id::int as "bookId", b.name as "bookName",
  p.start_chapter::int as "startChapter", p.start_verse::int as "startVerse",
  p.end_chapter::int as "endChapter", p.end_verse::int as "endVerse"`;

const withPassage = (r: Row): PbsWeek => ({ ...r, passage: formatPassage(r) });

@Injectable()
export class PrismaPbsWeekRepository extends PbsWeekRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async findOn(date: string) {
    // 기간이 겹치지 않아 많아야 한 행. pbs_weeks_no_overlap의 gist 인덱스를 탄다
    const [row] = await this.db.$queryRaw<Row[]>`
      select ${COLUMNS}
      from pbs_weeks p
      join bible_books b on b.id = p.book_id
      where daterange(p.start_date, p.end_date, '[]') @> ${date}::date`;
    return row ? withPassage(row) : null;
  }

  async list({ after, limit }: { after?: string; limit: number }) {
    // 전체 개수와 한 페이지를 한 번에. 기간이 겹치지 않아 start_date가 곧 유일한 정렬 키
    const [r] = await this.db.$queryRaw<{ total: number; items: Row[] }[]>`
      select
        (select count(*)::int from pbs_weeks) as total,
        coalesce((
          select json_agg(t order by t."startDate") from (
            select ${COLUMNS}
            from pbs_weeks p
            join bible_books b on b.id = p.book_id
            where ${after ?? null}::date is null or p.start_date > ${after ?? null}::date
            order by p.start_date
            limit ${limit}
          ) t
        ), '[]'::json) as items`;
    return { total: r.total, items: r.items.map(withPassage) };
  }

  async create(input: PbsWeekInput) {
    try {
      const { id } = await this.db.pbs_weeks.create({
        data: toColumns(input),
        select: { id: true },
      });
      return Number(id);
    } catch (e) {
      throw toPbsWeekError(e);
    }
  }

  async update(id: number, input: PbsWeekInput) {
    try {
      await this.db.pbs_weeks.update({ where: { id }, data: toColumns(input) });
    } catch (e) {
      if (isRecordNotFound(e)) throw new PbsWeekError('pbs_week_not_found');
      throw toPbsWeekError(e);
    }
  }
}

const toColumns = (w: PbsWeekInput) => ({
  // YYYY-MM-DD는 UTC 자정으로 읽히고, date 컬럼에는 그 날짜 그대로 들어간다 (DB 세션이 UTC)
  start_date: new Date(w.startDate),
  end_date: new Date(w.endDate),
  book_id: w.bookId,
  start_chapter: w.startChapter,
  start_verse: w.startVerse,
  end_chapter: w.endChapter,
  end_verse: w.endVerse,
});

/** 마이그레이션의 제약 → 도메인 에러. 모르는 에러는 그대로 */
function toPbsWeekError(e: unknown) {
  if (isForeignKeyViolation(e)) return new PbsWeekError('pbs_invalid_passage');
  switch (pgErrorOf(e)?.constraint) {
    case 'pbs_weeks_no_overlap':
      return new PbsWeekError('pbs_period_overlap');
    case 'pbs_weeks_date_order':
    case 'pbs_weeks_verse_order':
      return new PbsWeekError('pbs_invalid_range');
  }
  return e;
}
