import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

/** 무한 스크롤 목록의 공통 쿼리 */
export class CursorQuery {
  /** 직전 응답의 nextCursor. 첫 요청은 비운다 */
  @IsOptional() @IsString() cursor?: string;
  /** 한 번에 더 받을 개수 (기본 20, 최대 50) */
  @IsOptional() @Type(() => Number) @IsInt() limit?: number;
}

export class SearchGroupsQuery extends CursorQuery {
  /** 그룹 이름 검색어 (대소문자 무시, 부분 일치). 비우면 전체 */
  @IsOptional() @IsString() query?: string;
  /**
   * 카테고리 id로 거르기 (GET /groups/categories의 id)
   * @example "bible"
   */
  @IsOptional() @IsString() category?: string;
}

export class InviteCodeDto {
  /**
   * 초대 코드. 앞뒤 공백·대소문자는 상관없다
   * @example "a1b2c3d4"
   */
  @IsString() @IsNotEmpty() code!: string;
}

export class CreateGroupDto {
  /** 그룹 이름 */
  @IsString() @IsNotEmpty() name!: string;
  /** 그룹 소개 (기본 빈 문자열) */
  @IsOptional() @IsString() description: string = '';
  /** 카테고리 id 목록 (GET /groups/categories의 id, 중복 불가, 기본 없음) */
  @IsOptional() @IsArray() @IsString({ each: true }) categories: string[] = [];
  /** 공개 그룹으로 만들지 (기본 true). 공개 그룹만 검색에 나온다 */
  @IsOptional() @IsBoolean() isPublic: boolean = true;
  /**
   * 클라이언트가 만든 uuid. 같은 값으로 다시 보내면 새로 만들지 않고 처음 만든 그룹 id를 준다 (재시도 안전)
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() clientId!: string;
}

export class CreatePostDto {
  /** 제목 */
  @IsString() @IsNotEmpty() title!: string;
  /** 본문 */
  @IsString() description!: string;
  /**
   * 클라이언트가 만든 uuid. 같은 값으로 다시 보내면 처음 만든 글 id를 준다 (재시도 안전)
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() clientId!: string;
}

/** 보낸 필드만 바꾼다 */
export class UpdateGroupDto {
  /** 새 그룹 이름 */
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  /** 새 그룹 소개 */
  @IsOptional() @IsString() description?: string;
  /** 새 카테고리 id 목록 (통째로 바뀐다) */
  @IsOptional() @IsArray() @IsString({ each: true }) categories?: string[];
  /** 공개 여부 */
  @IsOptional() @IsBoolean() isPublic?: boolean;
}

export class CreateCommentDto {
  /** 답글이면 부모 댓글 id (같은 글의 댓글이어야 한다). 일반 댓글이면 비운다 */
  @IsOptional() @IsInt() parentId?: number;
  /** 댓글 내용 */
  @IsString() @IsNotEmpty() content!: string;
  /**
   * 클라이언트가 만든 uuid. 같은 값으로 다시 보내면 처음 만든 댓글 id를 준다 (재시도 안전)
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() clientId!: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ScheduleRangeQuery {
  /**
   * 기간 시작일 (YYYY-MM-DD, 이 날 포함)
   * @example "2026-12-01"
   */
  @Matches(DATE) from!: string;
  /**
   * 기간 종료일 (YYYY-MM-DD, 이 날 포함)
   * @example "2026-12-31"
   */
  @Matches(DATE) to!: string;
}

export class ChangeRoleDto {
  /**
   * 바꿀 역할: admin(관리자로 올리기) 또는 member(멤버로 내리기). 그룹장은 그룹장 넘기기로 바꾼다
   * @example "admin"
   */
  @IsIn(['admin', 'member']) role!: 'admin' | 'member';
}

export class TransferOwnershipDto {
  /**
   * 새 그룹장이 될 멤버의 사용자 id
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() userId!: string;
}
