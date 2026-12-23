import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Devotion, DevotionType, NewDevotion } from '../domain/devotion.entity';
import { DevotionRepository } from '../domain/devotion.repository';

@Injectable()
export class PrismaDevotionRepository extends DevotionRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async list(
    userId: string,
    type: DevotionType,
    { beforeId, limit }: { beforeId?: number; limit: number },
  ) {
    // 전체 개수와 한 페이지를 한 번에
    const [r] = await this.db.$queryRaw<
      {
        total: number;
        items: (Omit<Devotion, 'createdAt'> & { createdAt: string })[];
      }[]
    >`
      select
        (
          select count(*)::int from public.devotions
          where user_id = ${userId}::uuid and type = ${type}
        ) as total,
        coalesce((
          select json_agg(t order by t.id desc) from (
            select id, type, passage, meditation, observation, interpretation,
              application, completed_at is not null as completed,
              created_at as "createdAt"
            from public.devotions
            where user_id = ${userId}::uuid and type = ${type}
              and (${beforeId ?? null}::bigint is null or id < ${beforeId ?? null}::bigint)
            order by id desc
            limit ${limit}
          ) t
        ), '[]'::json) as items`;

    return {
      total: r.total,
      items: r.items.map((d) => ({ ...d, createdAt: new Date(d.createdAt) })),
    };
  }

  async upsert(userId: string, d: NewDevotion) {
    // 자동 저장이 몇 초마다 같은 clientId로 덮어쓴다. type이 다르면(다른 글) 건드리지 않는다
    const changed = await this.db.$executeRaw`
      insert into public.devotions (user_id, client_id, type, passage,
        meditation, observation, interpretation, application, completed_at)
      values (${userId}::uuid, ${d.clientId}::uuid, ${d.type}, ${d.passage},
        ${d.meditation ?? null}, ${d.observation ?? null},
        ${d.interpretation ?? null}, ${d.application ?? null},
        case when ${d.completed ?? false}::boolean then now() end)
      on conflict (user_id, client_id) do update set
        passage = excluded.passage,
        meditation = excluded.meditation,
        observation = excluded.observation,
        interpretation = excluded.interpretation,
        application = excluded.application,
        -- 한 번 다 쓴 글은 그 뒤 자동 저장이 와도 다 쓴 글로 남는다
        completed_at = coalesce(devotions.completed_at, excluded.completed_at)
      where devotions.type = excluded.type`;
    return changed > 0;
  }
}
