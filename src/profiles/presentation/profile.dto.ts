import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** 닉네임만 바꿀 수 있다 (이름은 가입할 때 정한 그대로). 앞뒤 공백은 빼고 저장한다 (DB 제약과 같은 길이) */
export class UpdateProfileDto {
  /**
   * 새 닉네임 (2~20자, 다른 사람과 겹치면 안 된다)
   * @example "따뜻한올리브12"
   */
  @Transform(trim) @IsString() @Length(2, 20) nickname!: string;
}
