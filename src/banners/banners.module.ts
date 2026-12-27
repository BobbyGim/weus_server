import { Module } from '@nestjs/common';
import { BannerRepository } from './domain/banner.repository';
import { PrismaBannerRepository } from './infrastructure/prisma-banner.repository';
import { AdminBannersController } from './presentation/admin-banners.controller';
import { BannersController } from './presentation/banners.controller';

@Module({
  controllers: [BannersController, AdminBannersController],
  providers: [{ provide: BannerRepository, useClass: PrismaBannerRepository }],
})
export class BannersModule {}
