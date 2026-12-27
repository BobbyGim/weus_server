import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type {
  DevotionType,
  DevotionVisibility,
} from '../domain/devotion.entity';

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

const VISIBILITIES = ['private', 'group', 'public'];

/** 새 글. 보내지 않은 칸은 비어 있다 */
export class CreateDevotionDto {
  /**
   * 앱이 작성 화면을 처음 열 때 만든 uuid. 같은 값으로 다시 보내면(재시도) 새로 만들지 않고 처음 만든 id를 준다
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() clientId!: string;
  /**
   * qt 또는 pbs (나중에 바꿀 수 없다)
   * @example "pbs"
   */
  @IsIn(TYPES) type!: DevotionType;
  /**
   * 본문 (성경 구절, 200자까지)
   * @example "로마서 8:1-11"
   */
  @IsString() @IsNotEmpty() @MaxLength(200) passage!: string;
  /**
   * QT 1: 기도한 시간, 일시정지를 뺀 누적 초 (0~86400). 타이머가 도는 동안 자동 저장으로 덮어쓴다
   * @example 300
   */
  @IsOptional() @IsInt() @Min(0) @Max(86400) prayerSeconds?: number | null;
  /** QT 3: 관찰 (5000자까지). 2 읽기는 passage 본문을 읽는 단계라 칸이 없다 */
  @IsOptional() @IsString() @MaxLength(5000) observation?: string | null;
  /** QT 4: 묵상 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) meditation?: string | null;
  /** QT 5: 적용 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) application?: string | null;
  /** PBS 1: 문단 나누기 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) paragraphs?: string | null;
  /** PBS 2: 한 줄 요약 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) summary?: string | null;
  /** PBS 3: 믿어야 할 것 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) belief?: string | null;
  /** PBS 4: 감사 찬양 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) praise?: string | null;
  /** PBS 5: 회개 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) repentance?: string | null;
  /** PBS 6: 간구 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) petition?: string | null;
  /** PBS 7: 즉시 취해야 할 것 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) action?: string | null;
  /** 저장 버튼이면 true (다 쓴 글로 표시). 자동 저장으로 처음 만들 때는 비운다 */
  @IsOptional() @IsBoolean() completed?: boolean;
  /**
   * 공개 범위: private(본인만, 기본), group(같은 그룹 멤버), public(전체)
   * @example "private"
   */
  @IsOptional() @IsIn(VISIBILITIES) visibility?: DevotionVisibility;
}

/** 바꿀 칸만 보낸다. 보내지 않은 칸은 그대로, null을 보내면 비운다 */
export class UpdateDevotionDto {
  /**
   * 본문 (성경 구절, 200자까지, 비울 수 없다)
   * @example "로마서 8:1-11"
   */
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) passage?: string;
  /**
   * QT 1: 기도한 시간, 일시정지를 뺀 누적 초 (0~86400). 타이머가 도는 동안 자동 저장으로 덮어쓴다
   * @example 300
   */
  @IsOptional() @IsInt() @Min(0) @Max(86400) prayerSeconds?: number | null;
  /** QT 3: 관찰 (5000자까지). 2 읽기는 passage 본문을 읽는 단계라 칸이 없다 */
  @IsOptional() @IsString() @MaxLength(5000) observation?: string | null;
  /** QT 4: 묵상 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) meditation?: string | null;
  /** QT 5: 적용 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) application?: string | null;
  /** PBS 1: 문단 나누기 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) paragraphs?: string | null;
  /** PBS 2: 한 줄 요약 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) summary?: string | null;
  /** PBS 3: 믿어야 할 것 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) belief?: string | null;
  /** PBS 4: 감사 찬양 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) praise?: string | null;
  /** PBS 5: 회개 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) repentance?: string | null;
  /** PBS 6: 간구 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) petition?: string | null;
  /** PBS 7: 즉시 취해야 할 것 (5000자까지) */
  @IsOptional() @IsString() @MaxLength(5000) action?: string | null;
  /** 저장 버튼이면 true. 한 번 true가 되면 되돌리지 않는다 (false는 무시) */
  @IsOptional() @IsBoolean() completed?: boolean;
  /**
   * 공개 범위: private(본인만), group(같은 그룹 멤버), public(전체)
   * @example "group"
   */
  @IsOptional() @IsIn(VISIBILITIES) visibility?: DevotionVisibility;
}
