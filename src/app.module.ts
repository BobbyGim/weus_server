import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdminsModule } from './admins/admins.module';
import { AuthModule } from './auth/auth.module';
import { BannersModule } from './banners/banners.module';
import { BibleModule } from './bible/bible.module';
import {
  AllExceptionsFilter,
  ResponseEnvelopeInterceptor,
} from './common/api-response';
import { DevotionsModule } from './devotions/devotions.module';
import { PbsWeeksModule } from './pbs-weeks/pbs-weeks.module';
import { GroupsModule } from './groups/groups.module';
import { PrismaModule } from './prisma/prisma.module';
import { PrayersModule } from './prayers/prayers.module';
import { ProfilesModule } from './profiles/profiles.module';
import { SchedulesModule } from './schedules/schedules.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    AdminsModule,
    GroupsModule,
    SchedulesModule,
    ProfilesModule,
    BannersModule,
    PrayersModule,
    BibleModule,
    DevotionsModule,
    PbsWeeksModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // main.ts가 아니라 여기서 걸어야 e2e 테스트 앱에도 똑같이 적용된다
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
