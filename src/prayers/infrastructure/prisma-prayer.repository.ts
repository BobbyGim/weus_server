import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrayerPeriodTotal } from '../domain/prayer.entity';
import { PrayerRepository } from '../domain/prayer.repository';

@Injectable()
export class PrismaPrayerRepository extends PrayerRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async saveSeconds(userId: string, clientId: string, seconds: number) {
    // greatest: 순서가 뒤바뀌어 늦게 도착한 예전 값이 덮어쓰지 않게
    await this.db.$executeRaw`
      insert into public.prayer_sessions (user_id, client_id, seconds)
      values (${userId}::uuid, ${clientId}::uuid, ${seconds})
      on conflict (user_id, client_id)
      do update set seconds = greatest(prayer_sessions.seconds, excluded.seconds)`;
  }

  async periodTotals(
    userId: string,
    period: 'day' | 'week' | 'month',
    from: string,
    to: string,
  ) {
    // 앱 사용자가 한국에 있어 경계를 한국 시간으로 자른다. date_trunc('week')는 월요일부터.
    // 칸이 from~to 밖으로 나가도 from~to 안의 기록만 센다
    return this.db.$queryRaw<PrayerPeriodTotal[]>`
      with bucket as (
        select s, s + ('1 ' || ${period})::interval as e
        from generate_series(
          date_trunc(${period}, ${from}::date::timestamp),
          ${to}::date::timestamp,
          ('1 ' || ${period})::interval
        ) s
      )
      select b.s::date::text as date,
        coalesce(sum(p.seconds), 0)::int as seconds, count(p.id)::int as count
      from bucket b
      left join public.prayer_sessions p
        on p.user_id = ${userId}::uuid
        and p.updated_at >= greatest(b.s, ${from}::date::timestamp) at time zone 'Asia/Seoul'
        and p.updated_at < least(b.e, (${to}::date + 1)::timestamp) at time zone 'Asia/Seoul'
      group by b.s
      order by b.s`;
  }
}
