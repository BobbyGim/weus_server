import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class ChapterPathParams {
  /**
   * 책 id (1 창세기 … 66 요한계시록)
   * @example 1
   */
  @Type(() => Number)
  @IsInt()
  bookId: number;
  /**
   * 장 (1부터)
   * @example 1
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  chapter: number;
}
