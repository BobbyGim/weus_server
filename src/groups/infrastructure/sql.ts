import { Prisma } from '../../generated/prisma/client';
import { Authored } from '../domain/group.entity';

/** userId가 groupId의 현재 멤버인지 (is_group_member()와 같다, 삭제된 그룹은 아님) */
export const isActiveMember = (groupId: number, userId: string) => Prisma.sql`
  exists (
    select 1 from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = ${groupId}
      and m.user_id = ${userId}::uuid
      and m.left_at is null
      and g.deleted_at is null
  )`;

/** 글·댓글·일정 행의 소유 정보 (삭제 권한 판단용) */
export const toAuthored = (
  row: { group_id: bigint; author_id: string | null } | null,
): Authored | null =>
  row && { groupId: Number(row.group_id), authorId: row.author_id };
