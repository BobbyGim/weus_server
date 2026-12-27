import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CacheFor } from '../../common/cache-control';
import { Authenticated } from '../../auth/supabase-auth.guard';
import { HomeBanner } from '../domain/banner.entity';
import { BannerRepository } from '../domain/banner.repository';

@ApiTags('banners')
@Controller('banners')
@Authenticated()
export class BannersController {
  constructor(private readonly banners: BannerRepository) {}

  /**
   * 홈 배너 목록
   *
   * @remarks 지금 노출 기간인 배너만 sortOrder 작은 순, 같으면 최근 생성 순으로 준다. 노출 시작·종료 시각은 정확히 지켜진다.
   * 서버가 5분 캐시해서, 관리자 API(POST·PATCH /admin/banners)로 고치면 바로, DB를 직접 고치면 최대 5분 늦게 반영된다.
   * 응답에 Cache-Control: private, max-age=60 이 붙는다. 노출 기간이 끝난 배너가 앱에 1분 넘게 남지 않게 짧게 둔다.
   */
  @Get()
  @CacheFor(60, 'private')
  home(): Promise<HomeBanner[]> {
    return this.banners.findActive(new Date());
  }
}
