import { HttpException } from '@nestjs/common';
import { BibleRepository } from '../domain/bible.repository';
import { BibleController } from './bible.controller';

const genesis = {
  id: 1,
  code: 'GEN',
  name: '창세기',
  chapterCount: 2,
  verseCounts: [31, 25],
};
const chapterOne = {
  bookId: 1,
  bookName: '창세기',
  chapter: 1,
  verses: [],
  sections: [],
};

function controller(repo: Partial<BibleRepository>) {
  return new BibleController({
    books: () => Promise.resolve([genesis]),
    chapter: () => Promise.resolve(chapterOne),
    ...repo,
  });
}

async function errorOf(p: Promise<unknown>) {
  const e = await p.catch((err: unknown) => err);
  expect(e).toBeInstanceOf(HttpException);
  const ex = e as HttpException;
  return [ex.getStatus(), (ex.getResponse() as { code: string }).code];
}

describe('BibleController.chapter', () => {
  it('있는 장이면 본문을 준다', async () => {
    await expect(
      controller({}).chapter({ bookId: 1, chapter: 1 }),
    ).resolves.toBe(chapterOne);
  });

  it('없는 책이면 404 book_not_found', async () => {
    expect(
      await errorOf(controller({}).chapter({ bookId: 67, chapter: 1 })),
    ).toEqual([404, 'book_not_found']);
  });

  it('책에 없는 장이면 DB를 읽지 않고 404 chapter_not_found', async () => {
    const chapter = jest.fn();
    expect(
      await errorOf(controller({ chapter }).chapter({ bookId: 1, chapter: 3 })),
    ).toEqual([404, 'chapter_not_found']);
    expect(chapter).not.toHaveBeenCalled();
  });

  it('DB 오류면 503 bible_load_failed', async () => {
    const repo = {
      chapter: () => Promise.reject(new Error('connection lost')),
    };
    expect(
      await errorOf(controller(repo).chapter({ bookId: 1, chapter: 1 })),
    ).toEqual([503, 'bible_load_failed']);
  });
});

describe('BibleController.books', () => {
  it('DB 오류면 503 bible_load_failed', async () => {
    const repo = { books: () => Promise.reject(new Error('connection lost')) };
    expect(await errorOf(controller(repo).books())).toEqual([
      503,
      'bible_load_failed',
    ]);
  });
});
