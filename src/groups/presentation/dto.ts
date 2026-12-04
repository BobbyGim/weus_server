import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() limit?: number;
}

export class MyGroupsQuery extends PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() afterId?: number;
}

export class GroupHomeQuery extends PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() beforeId?: number;
}

export class SearchGroupsQuery extends PageQuery {
  @IsOptional() @IsString() query?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsInt() afterCount?: number;
  @IsOptional() @Type(() => Number) @IsInt() afterId?: number;
}

export class InviteCodeDto {
  @IsString() @IsNotEmpty() code!: string;
}

export class CreateGroupDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description: string = '';
  @IsOptional() @IsArray() @IsString({ each: true }) categories: string[] = [];
  @IsOptional() @IsBoolean() isPublic: boolean = true;
  /** 재시도해도 한 번만 만들어지게 클라이언트가 정하는 uuid */
  @IsUUID() clientId!: string;
}

export class CreatePostDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() description!: string;
  @IsUUID() clientId!: string;
}
