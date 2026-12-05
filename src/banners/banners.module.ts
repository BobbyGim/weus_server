import { Module } from '@nestjs/common';
import { BannerRepository } from './domain/banner.repository';
import { PrismaBannerRepository } from './infrastructure/prisma-banner.repository';
import { BannersController } from './presentation/banners.controller';

@Module({
  controllers: [BannersController],
  providers: [{ provide: BannerRepository, useClass: PrismaBannerRepository }],
})
export class BannersModule {}
