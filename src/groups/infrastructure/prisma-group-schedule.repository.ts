import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GroupSchedule } from '../domain/group.entity';
import { GroupScheduleRepository } from '../domain/group-schedule.repository';
import { toAuthored } from './sql';

/** postgres 롤로 붙어 RLS가 적용되지 않는다. 권한 확인은 application 레이어에서 한다. */
@Injectable()
export class PrismaGroupScheduleRepository extends GroupScheduleRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async findMine(userId: string, from: string, to: string) {
    const rows = await this.db.$queryRaw<
      {
        id: bigint;
        group_id: bigint;
        group_name: string;
        title: string;
        description: string;
        start_date: string;
        end_date: string;
        can_edit: boolean;
        created_at: Date;
        updated_at: Date;
      }[]
    >`
      select s.id, s.group_id, g.name as group_name, s.title, s.description,
        s.start_date::text as start_date, s.end_date::text as end_date,
        coalesce(s.author_id = ${userId}::uuid, false) or m.role in ('owner', 'admin') as can_edit,
        s.created_at, s.updated_at
      from public.group_members m
      join public.groups g on g.id = m.group_id
      join public.group_schedules s on s.group_id = m.group_id
      where m.user_id = ${userId}::uuid
        and m.left_at is null
        and g.deleted_at is null
        and s.deleted_at is null
        and s.start_date <= ${to}::date
        and s.end_date >= ${from}::date
      order by s.start_date, s.id`;

    return rows.map((r): GroupSchedule => ({
      id: Number(r.id),
      groupId: Number(r.group_id),
      groupName: r.group_name,
      title: r.title,
      description: r.description,
      startDate: r.start_date,
      endDate: r.end_date,
      canEdit: r.can_edit,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async findAuthor(scheduleId: number) {
    const s = await this.db.group_schedules.findUnique({
      where: { id: scheduleId },
      select: { group_id: true, author_id: true },
    });
    return toAuthored(s);
  }

  async softDelete(scheduleId: number) {
    await this.db.group_schedules.updateMany({
      where: { id: scheduleId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }
}
