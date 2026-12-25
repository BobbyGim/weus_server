import { formatPassage } from './pbs-week.entity';

const at = (sc: number, sv: number, ec: number, ev: number) =>
  formatPassage({
    bookName: '창세기',
    startChapter: sc,
    startVerse: sv,
    endChapter: ec,
    endVerse: ev,
  });

describe('formatPassage', () => {
  it('같은 장', () => expect(at(1, 1, 1, 31)).toBe('창세기 1:1-31'));
  it('장을 넘음', () => expect(at(1, 1, 2, 3)).toBe('창세기 1:1-2:3'));
  it('한 절', () => expect(at(1, 1, 1, 1)).toBe('창세기 1:1'));
});
