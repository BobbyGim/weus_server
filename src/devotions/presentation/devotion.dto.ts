import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import type { DevotionType } from '../domain/devotion.entity';

const TYPES = ['qt', 'pbs'];

export class DevotionListQuery {
  /**
   * qt 또는 pbs
   * @example "pbs"
   */
  @IsIn(TYPES) type!: DevotionType;
  /** 직전 응답의 nextCursor. 첫 요청은 비운다 */
  @IsOptional() @IsString() cursor?: string;
  /** 한 번에 더 받을 개수 (기본 20, 최대 50) */
  @IsOptional() @Type(() => Number) @IsInt() limit?: number;
}

export class DevotionPathParams {
  /**
   * 앱이 작성 화면을 처음 열 때 만든 uuid. 같은 값으로 다시 보내면 그 글을 덮어쓴다
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() clientId!: string;
}

/** 글 전체. 보내지 않았거나 null인 칸은 비운다 */
export class SaveDevotionDto {
  /**
   * qt 또는 pbs
   * @example "pbs"
   */
  @IsIn(TYPES) type!: DevotionType;
  /**
   * 본문 (성경 구절, 200자까지)
   * @example "로마서 8:1-11"
   */
  @IsString() @IsNotEmpty() @MaxLength(200) passage!: string;
  /** QT: 묵상 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) meditation?: string | null;
  /** PBS: 관찰 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) observation?: string | null;
  /** PBS: 해석 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) interpretation?: string | null;
  /** QT·PBS: 적용 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) application?: string | null;
  /** 저장 버튼이면 true (다 쓴 글로 표시). 자동 저장은 비운다. 한 번 true가 되면 되돌리지 않는다 */
  @IsOptional() @IsBoolean() completed?: boolean;
}
