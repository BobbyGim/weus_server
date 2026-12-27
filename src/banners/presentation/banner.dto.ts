import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Equals,
  IsDate,
  IsInt,
  IsOptional,
  IsUrl,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateBannerDto {
  /**
   * 배너 이미지 공개 URL (banners 버킷). 비율 2:1, 1200x600px PNG 권장
   * @example "https://vbuvsjqozztjfbjfbiwk.supabase.co/storage/v1/object/public/banners/event.png"
   */
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl!: string;
  /**
   * 누르면 이동할 곳. /로 시작하면 앱 안 경로, 그 밖은 https:// 외부 URL. null이면 이동 없음
   * @example "/group/explore"
   */
  @IsOptional()
  @Matches(/^(\/|https:\/\/)\S*$/)
  linkUrl?: string | null;
  /**
   * 노출 시작 (포함, ISO 8601)
   * @example "2026-12-27T00:00:00+09:00"
   */
  @Type(() => Date) @IsDate() startsAt!: Date;
  /**
   * 노출 종료 (미포함, ISO 8601). 시작보다 뒤
   * @example "2027-01-03T00:00:00+09:00"
   */
  @Type(() => Date) @IsDate() endsAt!: Date;
  /**
   * 작을수록 앞. 같으면 최근에 만든 배너가 앞. 비우면 9
   * @example 9
   */
  @IsOptional() @IsInt() @Min(0) @Max(32767) sortOrder?: number;
}

/** 보낸 칸만 바꾼다 */
export class UpdateBannerDto extends PartialType(CreateBannerDto) {
  /**
   * null만 보낼 수 있다: 지운 배너의 삭제를 취소한다. 지우려면 DELETE를 쓴다
   * @example null
   */
  // Swagger 플러그인이 `null` 타입을 못 읽어 순환 참조 에러가 나서 손으로 적는다
  @ApiProperty({ type: String, nullable: true, required: false })
  @ValidateIf((o: UpdateBannerDto) => o.deletedAt !== undefined)
  @Equals(null)
  deletedAt?: null;
}
