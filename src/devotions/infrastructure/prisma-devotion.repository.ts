import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { isUniqueViolation } from '../../prisma/prisma-errors';
import {
  Devotion,
  DevotionDetail,
  DevotionPatch,
  DevotionType,
  NewDevotion,
} from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';

/** 목록·상세가 함께 쓰는 칸. from public.devotions d 로 부른다 */
const COLUMNS = Prisma.sql`
  d.id::int, d.type, d.passage,
  d.prayer_seconds as "prayerSeconds", d.observation, d.meditation, d.application,
  d.paragraphs, d.summary, d.belief, d.praise, d.repentance, d.petition, d.action,
  d.completed_at is not null as completed, d.completed_at as "completedAt",
  d.visibility, d.created_at as "createdAt", d.updated_at as "updatedAt"`;

@Injectable()
export class PrismaDevotionRepository extends DevotionRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async list(
    userId: string,
    type: DevotionType,
    {
      beforeId,
      limit,
      completedOnly = false,
    }: { beforeId?: number; limit: number; completedOnly?: boolean },
  ) {
    // 전체 개수와 한 페이지를 한 번에
    const [r] = await this.db.$queryRaw<
      {
        total: number;
        items: (Omit<Devotion, 'createdAt' | 'updatedAt' | 'completedAt'> & {
          createdAt: string;
          updatedAt: string;
          completedAt: string | null;
        })[];
      }[]
    >`
      select
        (
          select count(*)::int from public.devotions
          where user_id = ${userId}::uuid and type = ${type}
            and deleted_at is null
            and (not ${completedOnly} or completed_at is not null)
        ) as total,
        coalesce((
          select json_agg(t order by t.id desc) from (
            select ${COLUMNS}
            from public.devotions d
            where d.user_id = ${userId}::uuid and d.type = ${type}
              and d.deleted_at is null
              and (not ${completedOnly} or d.completed_at is not null)
              and (${beforeId ?? null}::bigint is null or d.id < ${beforeId ?? null}::bigint)
            order by d.id desc
            limit ${limit}
          ) t
        ), '[]'::json) as items`;

    return {
      total: r.total,
      items: r.items.map((d) => ({
        ...d,
        createdAt: new Date(d.createdAt),
        updatedAt: new Date(d.updatedAt),
        completedAt: d.completedAt ? new Date(d.completedAt) : null,
      })),
    };
  }

  async completedOn(userId: string, type: DevotionType, date: string) {
    // 한국 날짜 하루를 UTC 시각 범위로 바꿔 거른다
    const [r] = await this.db.$queryRaw<{ id: number }[]>`
      select id::int from public.devotions
      where user_id = ${userId}::uuid and type = ${type}
        and deleted_at is null
        and completed_at >= ${date}::date::timestamp at time zone 'Asia/Seoul'
        and completed_at < (${date}::date + 1)::timestamp at time zone 'Asia/Seoul'
      order by completed_at desc
      limit 1`;
    return r ? this.byId(r.id) : null;
  }

  async pbsWeekOf(userId: string, date: string) {
    // 관리자가 정한 기간이 없으면 그 날이 든 일요일~토요일 (dow: 일요일 0)
    const [r] = await this.db.$queryRaw<
      { id: number | null; startDate: string; endDate: string }[]
    >`
      with set_week as (
        select start_date, end_date from public.pbs_weeks
        where daterange(start_date, end_date, '[]') @> ${date}::date
      ),
      week as (
        select coalesce((select start_date from set_week),
                        ${date}::date - extract(dow from ${date}::date)::int) as s,
               coalesce((select end_date from set_week),
                        ${date}::date - extract(dow from ${date}::date)::int + 6) as e
      )
      select week.s::text as "startDate", week.e::text as "endDate",
        (
          select id::int from public.devotions
          where user_id = ${userId}::uuid and type = 'pbs'
            and deleted_at is null
            and completed_at >= week.s::timestamp at time zone 'Asia/Seoul'
            and completed_at < (week.e + 1)::timestamp at time zone 'Asia/Seoul'
          order by completed_at desc
          limit 1
        ) as id
      from week`;
    const devotion = r.id === null ? null : await this.byId(r.id);
    return {
      done: devotion !== null,
      startDate: r.startDate,
      endDate: r.endDate,
      devotion,
    };
  }

  /** 목록 항목과 같은 모양으로 한 편 */
  private async byId(id: number): Promise<Devotion | null> {
    const [row] = await this.db.$queryRaw<Devotion[]>`
      select ${COLUMNS}
      from public.devotions d where d.id = ${id} and d.deleted_at is null`;
    return row ?? null;
  }

  async findIdByClientId(userId: string, clientId: string) {
    const row = await this.db.devotions.findUnique({
      where: { user_id_client_id: { user_id: userId, client_id: clientId } },
      select: { id: true },
    });
    return row ? Number(row.id) : null;
  }

  async insert(userId: string, d: NewDevotion) {
    try {
      const { id } = await this.db.devotions.create({
        data: {
          user_id: userId,
          client_id: d.clientId,
          type: d.type,
          passage: d.passage,
          prayer_seconds: d.prayerSeconds ?? null,
          observation: d.observation ?? null,
          meditation: d.meditation ?? null,
          application: d.application ?? null,
          paragraphs: d.paragraphs ?? null,
          summary: d.summary ?? null,
          belief: d.belief ?? null,
          praise: d.praise ?? null,
          repentance: d.repentance ?? null,
          petition: d.petition ?? null,
          action: d.action ?? null,
          completed_at: d.completed ? new Date() : null,
          visibility: d.visibility ?? 'private',
        },
        select: { id: true },
      });
      return Number(id);
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  async findVisible(id: number, viewerId: string) {
    // 남의 글은 다 쓴(저장 버튼) 글만, 공개 범위 안일 때만. group은 지금 같은 그룹에 함께 있는 멤버
    const [row] = await this.db.$queryRaw<DevotionDetail[]>`
      select ${COLUMNS}, p.name as "authorName",
             d.user_id = ${viewerId}::uuid as "isMine"
      from public.devotions d
      left join public.profiles p on p.id = d.user_id
      where d.id = ${id} and d.deleted_at is null
        and (
          d.user_id = ${viewerId}::uuid
          or (d.completed_at is not null and (
            d.visibility = 'public'
            or (d.visibility = 'group' and exists (
              select 1 from public.group_members mine
              join public.group_members theirs on theirs.group_id = mine.group_id
              join public.groups g on g.id = mine.group_id
              where mine.user_id = ${viewerId}::uuid
                and theirs.user_id = d.user_id
                and mine.left_at is null and theirs.left_at is null
                and g.deleted_at is null
            ))
          ))
        )`;
    return row ?? null;
  }

  async update(
    id: number,
    { completed, prayerSeconds, ...fields }: DevotionPatch,
  ) {
    await this.db.$transaction(async (tx) => {
      // undefined인 칸은 Prisma가 건드리지 않는다
      await tx.devotions.update({
        where: { id },
        data: { ...fields, prayer_seconds: prayerSeconds },
      });
      // 한 번 다 쓴 글은 처음 저장한 시각을 남긴다
      if (completed) {
        await tx.devotions.updateMany({
          where: { id, completed_at: null },
          data: { completed_at: new Date() },
        });
      }
    });
  }

  async softDelete(id: number) {
    await this.db.devotions.updateMany({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }
}
