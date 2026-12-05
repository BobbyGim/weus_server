import { Injectable } from '@nestjs/common';
import { MemoryCache, MINUTE } from '../../common/memory-cache';
import { PrismaService } from '../../prisma/prisma.service';
import { SharedSchedule } from '../domain/schedule.entity';
import { ScheduleRepository } from '../domain/schedule.repository';

const cache = new MemoryCache();

@Injectable()
export class PrismaScheduleRepository extends ScheduleRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  /** 모든 사용자가 같은 목록이라 1분 캐시 (관리자가 바꾸면 최대 1분 늦게 반영) */
  async findShared() {
    const rows = await cache.wrap('shared', MINUTE, () =>
      this.db.schedules.findMany({
        where: { deleted_at: null },
        orderBy: [{ start_date: 'asc' }, { id: 'asc' }],
      }),
    );
    return rows.map((r): SharedSchedule => ({
      id: Number(r.id),
      title: r.title,
      description: r.description,
      // date 컬럼은 UTC 자정의 Date로 온다
      startDate: r.start_date.toISOString().slice(0, 10),
      endDate: r.end_date.toISOString().slice(0, 10),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }
}
