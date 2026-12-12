import {
  Controller,
  Get,
  Logger,
  NotFoundException,
  Param,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated } from '../../auth/supabase-auth.guard';
import { CacheFor } from '../../common/cache-control';
import { BibleBooks, BibleChapter } from '../domain/bible.entity';
import { BibleRepository } from '../domain/bible.repository';
import { ChapterPathParams } from './bible.dto';

export const BIBLE_ERRORS = {
  book_not_found: '없는 성경이에요',
  chapter_not_found: '없는 장이에요',
  bible_load_failed: '성경을 불러오지 못했어요. 잠시 후 다시 시도해 주세요',
};

const OLD_TESTAMENT_LAST = 39; // 말라기

/** 성경전서 개역한글판 (대한성서공회). 앱은 이 출처를 화면에 표기해야 한다 */
@ApiTags('bible')
@Controller('bible')
@Authenticated()
export class BibleController {
  private readonly logger = new Logger(BibleController.name);

  constructor(private readonly bible: BibleRepository) {}

  /**
   * 성경 책 목록 (구약·신약)
   *
   * @remarks 권 → 장 → 절을 고르는 화면에 쓴다. 각 책의 `chapterCount`가 장 개수, `verseCounts`가 장마다 절 개수다 (예: 창세기 50장, 1장은 31절).
   * 본문이 바뀌지 않아 서버가 만료 없이 캐시하고 (서버를 다시 켜야 DB 변경이 반영된다), 응답에 Cache-Control: private, max-age=86400 이 붙는다.
   * @throws {503} bible_load_failed: DB에서 불러오지 못함 (잠시 후 다시 시도)
   */
  @Get('books')
  @CacheFor(86400, 'private')
  async books(): Promise<BibleBooks> {
    const books = await this.load(() => this.bible.books());
    return {
      oldTestament: books.filter((b) => b.id <= OLD_TESTAMENT_LAST),
      newTestament: books.filter((b) => b.id > OLD_TESTAMENT_LAST),
    };
  }

  /**
   * 장 본문
   *
   * @remarks 한 장의 모든 절을 1절부터 준다. 특정 절로 가려면 받은 `verses`에서 그 절로 스크롤한다.
   * `sections`는 단락 소제목으로, 각 소제목을 `verse` 절 바로 위에 보여 준다.
   * 소제목은 Berean Standard Bible(퍼블릭 도메인)의 소제목을 한국어로 옮긴 것이다.
   * 서버가 만료 없이 캐시하고 (서버를 다시 켜야 소제목 수정 등이 반영된다), 응답에 Cache-Control: private, max-age=86400 이 붙는다.
   * @throws {404} book_not_found: 없는 책 (bookId가 1~66이 아님)
   * @throws {404} chapter_not_found: 그 책에 없는 장
   * @throws {503} bible_load_failed: DB에서 불러오지 못함 (잠시 후 다시 시도)
   */
  @Get('books/:bookId/chapters/:chapter')
  @CacheFor(86400, 'private')
  async chapter(
    @Param() { bookId, chapter }: ChapterPathParams,
  ): Promise<BibleChapter> {
    const books = await this.load(() => this.bible.books());
    const book = books.find((b) => b.id === bookId);
    if (!book) throw notFound('book_not_found');
    if (chapter > book.chapterCount) throw notFound('chapter_not_found');

    const found = await this.load(() => this.bible.chapter(bookId, chapter));
    if (!found) throw notFound('chapter_not_found');
    return found;
  }

  /** DB 오류를 bible_load_failed로 바꾼다 (원인은 로그에만) */
  private async load<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      this.logger.error(error);
      throw new ServiceUnavailableException({
        code: 'bible_load_failed',
        message: BIBLE_ERRORS.bible_load_failed,
      });
    }
  }
}

const notFound = (code: 'book_not_found' | 'chapter_not_found') =>
  new NotFoundException({ code, message: BIBLE_ERRORS[code] });
