import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** 보낸 필드만 바꾼다. 앞뒤 공백은 빼고 저장한다 (DB 제약과 같은 길이) */
export class UpdateProfileDto {
  /**
   * 새 이름 (1~50자)
   * @example "김정현"
   */
  @IsOptional() @Transform(trim) @IsString() @Length(1, 50) name?: string;
  /**
   * 새 닉네임 (2~20자, 다른 사람과 겹치면 안 된다)
   * @example "따뜻한올리브12"
   */
  @IsOptional() @Transform(trim) @IsString() @Length(2, 20) nickname?: string;
}
