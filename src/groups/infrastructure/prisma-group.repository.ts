import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { MemoryCache, MINUTE } from '../../common/memory-cache';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GroupCategory,
  Counted,
  GroupChanges,
  GroupDetail,
  GroupFeed,
  GroupPreview,
  GroupSummary,
  JoinRequestStatus,
  LockedJoinRequest,
  MemberRole,
  MyJoinRequest,
  NewGroup,
  PendingJoinRequest,
  PostSummary,
  SearchParams,
} from '../domain/group.entity';
import { GroupRepository } from '../domain/group.repository';
import { isUniqueViolation } from '../../prisma/prisma-errors';
import { isActiveMember } from './sql';
import { CATEGORY_ERRORS, toTriggerError } from './trigger-errors';

type Db = PrismaService | Prisma.TransactionClient;

// 트랜잭션마다 레포지토리를 새로 만들어서 캐시는 파일 단위로 둔다
const cache = new MemoryCache();

/**
 * postgres 롤로 붙어 RLS가 적용되지 않는다. 권한 확인은 application 레이어에서 한다.
 * member_count·카테고리 검사·updated_at은 DB 트리거가 그대로 처리한다.
 */
@Injectable()
export class PrismaGroupRepository extends GroupRepository {
  constructor(@Inject(PrismaService) private readonly db: Db) {
    super();
  }

  transaction<T>(fn: (repo: GroupRepository) => Promise<T>): Promise<T> {
    // 이미 트랜잭션 안이면 그대로 이어서 쓴다
    if (!('$transaction' in this.db)) return fn(this);
    return this.db.$transaction((tx) => fn(new PrismaGroupRepository(tx)));
  }

  // ── 멤버십 ──

  async isMember(groupId: number, userId: string) {
    return (await this.findActiveRole(groupId, userId)) !== null;
  }

  async isOwner(groupId: number, userId: string) {
    return (await this.findActiveRole(groupId, userId)) === 'owner';
  }

  async isManager(groupId: number, userId: string) {
    const role = await this.findActiveRole(groupId, userId);
    return role === 'owner' || role === 'admin';
  }

  async setRole(groupId: number, userId: string, role: MemberRole) {
    await this.db.group_members.updateMany({
      where: { group_id: groupId, user_id: userId, left_at: null },
      data: { role },
    });
  }

  async findActiveRole(groupId: number, userId: string) {
    const m = await this.db.group_members.findFirst({
      where: {
        group_id: groupId,
        user_id: userId,
        left_at: null,
        groups: { deleted_at: null },
      },
      select: { role: true },
    });
    return (m?.role as MemberRole | undefined) ?? null;
  }

  async hasOtherActiveMembers(groupId: number, userId: string) {
    const n = await this.db.group_members.count({
      where: { group_id: groupId, user_id: { not: userId }, left_at: null },
    });
    return n > 0;
  }

  async markLeft(groupId: number, userId: string) {
    await this.db.group_members.updateMany({
      where: { group_id: groupId, user_id: userId },
      data: { left_at: new Date() },
    });
  }

  async removeMember(groupId: number, userId: string, removedBy: string) {
    await this.db.group_members.updateMany({
      where: { group_id: groupId, user_id: userId, left_at: null },
      data: { left_at: new Date(), removed_by: removedBy },
    });
  }

  async addOrRejoinMember(groupId: number, userId: string) {
    await this.db.$executeRaw`
      insert into public.group_members (group_id, user_id)
      values (${groupId}, ${userId}::uuid)
      on conflict (group_id, user_id) do update
      set role = 'member', joined_at = now(), left_at = null, removed_by = null
      where public.group_members.left_at is not null`;
  }

  // ── 그룹 ──

  async findMyGroups(
    userId: string,
    afterId: number | undefined,
    limit: number,
  ): Promise<Counted<GroupSummary>> {
    // 전체 수 + 커서 다음 묶음을 한 번에
    const [r] = await this.db.$queryRaw<
      { total: number; items: GroupSummary[] }[]
    >`
      with mine as (
        select g.id, g.name, g.description, g.categories, g.member_count, m.role
        from public.group_members m
        join public.groups g on g.id = m.group_id
        where m.user_id = ${userId}::uuid
          and m.left_at is null
          and g.deleted_at is null
      )
      select
        (select count(*)::int from mine) as total,
        coalesce((
          select json_agg(t order by t.id desc) from (
            select id, name, description, categories,
              member_count as "memberCount",
              case when role in ('owner', 'admin') then (
                select count(*)::int from public.group_join_requests r
                where r.group_id = mine.id and r.status = 'pending'
              ) else 0 end as "pendingRequestCount"
            from mine
            where ${afterId ?? null}::bigint is null or id < ${afterId ?? null}::bigint
            order by id desc
            limit ${limit}
          ) t
        ), '[]'::json) as items`;
    return r;
  }

  async findGroupIdByClientId(userId: string, clientId: string) {
    const g = await this.db.groups.findFirst({
      where: { created_by: userId, client_id: clientId },
      select: { id: true },
    });
    return g ? Number(g.id) : null;
  }

  async insertGroupWithOwner(
    userId: string,
    group: NewGroup,
    inviteCode: string,
  ) {
    try {
      return await this.transaction(async (repo) => {
        const { db } = repo as PrismaGroupRepository;
        const { id } = await db.groups.create({
          data: {
            name: group.name,
            description: group.description,
            invite_code: inviteCode,
            created_by: userId,
            client_id: group.clientId,
            is_public: group.isPublic,
            categories: group.categories,
          },
          select: { id: true },
        });
        await db.group_members.create({
          data: { group_id: id, user_id: userId, role: 'owner' },
        });
        return Number(id);
      });
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw toTriggerError(e, CATEGORY_ERRORS);
    }
  }

  async searchPublicGroups(
    userId: string,
    p: SearchParams,
  ): Promise<Counted<GroupPreview>> {
    // 검색어의 \ % _ 는 글자 그대로
    const q = p.query.replace(/[\\%_]/g, (c) => `\\${c}`);
    // 조건에 맞는 전체 수 + 커서 다음 묶음을 한 번에
    const [r] = await this.db.$queryRaw<
      { total: number; items: GroupPreview[] }[]
    >`
      with matched as (
        select g.id, g.name, g.description, g.categories, g.member_count
        from public.groups g
        where g.is_public
          and g.deleted_at is null
          and not exists (
            select 1 from public.group_members m
            where m.group_id = g.id and m.user_id = ${userId}::uuid and m.left_at is null
          )
          and (${q} = '' or lower(g.name) like '%' || ${q} || '%')
          and (${p.category ?? null}::text is null or g.categories @> array[${p.category ?? null}::text])
      )
      select
        (select count(*)::int from matched) as total,
        coalesce((
          select json_agg(t order by t."memberCount" desc, t.id desc) from (
            select id, name, description, categories,
              member_count as "memberCount",
              false as "isMember",
              exists (
                select 1 from public.group_join_requests r
                where r.group_id = matched.id and r.user_id = ${userId}::uuid and r.status = 'pending'
              ) as "isPending"
            from matched
            where ${p.afterId ?? null}::bigint is null
              or (member_count, id) < (${p.afterCount ?? null}::int, ${p.afterId ?? null}::bigint)
            order by member_count desc, id desc
            limit ${p.limit}
          ) t
        ), '[]'::json) as items`;
    return r;
  }

  async findPreviewByCode(userId: string, inviteCode: string) {
    const [r] = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        ${membershipColumns(userId)}
      from public.groups g
      where g.invite_code = ${inviteCode} and g.deleted_at is null`;
    return r ? toPreview(r) : null;
  }

  async findPublicGroup(userId: string, groupId: number) {
    const [r] = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        ${membershipColumns(userId)}
      from public.groups g
      where g.id = ${groupId} and g.is_public and g.deleted_at is null`;
    return r ? toPreview(r) : null;
  }

  async findActiveGroupIdByCode(inviteCode: string) {
    const g = await this.db.groups.findFirst({
      where: { invite_code: inviteCode, deleted_at: null },
      select: { id: true },
    });
    return g ? Number(g.id) : null;
  }

  async isPublicGroupActive(groupId: number) {
    const n = await this.db.groups.count({
      where: { id: groupId, is_public: true, deleted_at: null },
    });
    return n > 0;
  }

  /** 관리자만 바꾸는 표라 5분 캐시 (바꾸면 최대 5분 늦게 반영) */
  findCategories(): Promise<GroupCategory[]> {
    return cache.wrap('categories', 5 * MINUTE, () =>
      this.db.group_categories.findMany({
        select: { id: true, name: true },
        orderBy: { sort_order: 'asc' },
      }),
    );
  }

  async findDetail(groupId: number, userId: string) {
    // 그룹과 현재 멤버(프로필 포함)를 한 번에
    const [g] = await this.db.$queryRaw<
      {
        id: bigint;
        name: string;
        description: string;
        invite_code: string;
        categories: string[];
        is_public: boolean;
        member_count: number;
        members: {
          userId: string;
          role: MemberRole;
          name: string | null;
          nickname: string | null;
        }[];
      }[]
    >`
      select g.id, g.name, g.description, g.invite_code, g.categories, g.is_public, g.member_count,
        coalesce((
          select json_agg(
            json_build_object(
              'userId', m.user_id, 'role', m.role,
              'name', p.name, 'nickname', p.nickname
            )
            order by (m.role = 'owner') desc, (m.role = 'admin') desc, m.joined_at
          )
          from public.group_members m
          left join public.profiles p on p.id = m.user_id
          where m.group_id = g.id and m.left_at is null
        ), '[]'::json) as members
      from public.groups g
      where g.id = ${groupId} and g.deleted_at is null`;
    if (!g) return null;

    // 카테고리 이름은 5분 캐시한 표에서 (표 정렬 순서대로)
    const allCategories = await this.findCategories();

    const me = g.members.find((m) => m.userId === userId);
    return {
      id: Number(g.id),
      name: g.name,
      description: g.description,
      inviteCode: g.invite_code,
      categories: g.categories,
      categoryNames: allCategories
        .filter((c) => g.categories.includes(c.id))
        .map((c) => c.name),
      isPublic: g.is_public,
      memberCount: g.member_count,
      isOwner: me?.role === 'owner',
      // 멤버가 아니면 서비스가 not_group_member로 막으므로 이 값은 나가지 않는다
      myRole: me?.role ?? 'member',
      members: g.members.map((m) => ({
        userId: m.userId,
        name: m.name,
        nickname: m.nickname,
        isOwner: m.role === 'owner',
        role: m.role,
        isMe: m.userId === userId,
      })),
    } satisfies GroupDetail;
  }

  async updateGroup(groupId: number, changes: GroupChanges) {
    try {
      await this.db.groups.update({
        where: { id: groupId },
        data: {
          name: changes.name,
          description: changes.description,
          categories: changes.categories,
          is_public: changes.isPublic,
        },
      });
    } catch (e) {
      throw toTriggerError(e, CATEGORY_ERRORS);
    }
  }

  async lockGroup(groupId: number) {
    await this.db
      .$queryRaw`select 1 from public.groups where id = ${groupId} for update`;
  }

  async softDeleteGroup(groupId: number) {
    await this.db.groups.update({
      where: { id: groupId },
      data: { deleted_at: new Date() },
    });
  }

  // ── 글 ──

  async findFeed(
    groupId: number,
    userId: string,
    { beforeId, limit }: { beforeId?: number; limit: number },
  ): Promise<GroupFeed> {
    // 멤버 확인 + 전체 글 수 + 글 목록을 한 번에
    const [r] = await this.db.$queryRaw<
      {
        is_member: boolean;
        total: number;
        posts: (Omit<PostSummary, 'createdAt'> & { createdAt: string })[];
      }[]
    >`
      with me as (select ${isActiveMember(groupId, userId)} as ok)
      select
        (select ok from me) as is_member,
        case when (select ok from me) then (
          select count(*)::int from public.group_posts p
          where p.group_id = ${groupId} and p.deleted_at is null
        ) else 0 end as total,
        coalesce((
          select json_agg(t order by t.id desc) from (
            select p.id, p.title, pr.name as "authorName",
              coalesce(p.author_id = ${userId}::uuid, false) as "isMine",
              (
                select count(*)::int from public.group_post_comments c
                where c.post_id = p.id and c.deleted_at is null
              ) as "commentCount",
              p.created_at as "createdAt"
            from public.group_posts p
            left join public.profiles pr on pr.id = p.author_id
            where (select ok from me)
              and p.group_id = ${groupId}
              and p.deleted_at is null
              and (${beforeId ?? null}::bigint is null or p.id < ${beforeId ?? null}::bigint)
            order by p.id desc
            limit ${limit}
          ) t
        ), '[]'::json) as posts`;

    return {
      isMember: r.is_member,
      total: r.total,
      posts: r.posts.map((p) => ({ ...p, createdAt: new Date(p.createdAt) })),
    };
  }

  // ── 가입 신청 ──

  async upsertPendingJoinRequest(groupId: number, userId: string) {
    const [r] = await this.db.$queryRaw<{ id: bigint }[]>`
      with ins as (
        insert into public.group_join_requests (group_id, user_id)
        values (${groupId}, ${userId}::uuid)
        on conflict (group_id, user_id) where status = 'pending' do nothing
        returning id
      )
      select id from ins
      union all
      select id from public.group_join_requests
      where group_id = ${groupId} and user_id = ${userId}::uuid and status = 'pending'
      limit 1`;
    return Number(r.id);
  }

  async findMyPendingJoinRequests(userId: string) {
    const rows = await this.db.$queryRaw<
      { id: bigint; group_name: string; created_at: Date }[]
    >`
      select r.id, g.name as group_name, r.created_at
      from public.group_join_requests r
      join public.groups g on g.id = r.group_id
      where r.user_id = ${userId}::uuid
        and r.status = 'pending'
        and g.deleted_at is null
      order by r.created_at desc`;
    return rows.map((r): MyJoinRequest => ({
      id: Number(r.id),
      groupName: r.group_name,
      createdAt: r.created_at,
    }));
  }

  async findPendingJoinRequests(groupId: number) {
    const rows = await this.db.$queryRaw<
      { id: bigint; name: string; nickname: string; created_at: Date }[]
    >`
      select r.id, p.name, p.nickname, r.created_at
      from public.group_join_requests r
      join public.profiles p on p.id = r.user_id
      where r.group_id = ${groupId} and r.status = 'pending'
      order by r.created_at`;
    return rows.map((r): PendingJoinRequest => ({
      id: Number(r.id),
      name: r.name,
      nickname: r.nickname,
      createdAt: r.created_at,
    }));
  }

  async cancelPendingJoinRequest(groupId: number, userId: string) {
    await this.db.group_join_requests.updateMany({
      where: { group_id: groupId, user_id: userId, status: 'pending' },
      data: { status: 'cancelled', decided_at: new Date() },
    });
  }

  async lockJoinRequest(requestId: number): Promise<LockedJoinRequest | null> {
    const [r] = await this.db.$queryRaw<
      { group_id: bigint; user_id: string; status: JoinRequestStatus }[]
    >`
      select group_id, user_id, status::text as status
      from public.group_join_requests
      where id = ${requestId}
      for update`;
    return r
      ? { groupId: Number(r.group_id), userId: r.user_id, status: r.status }
      : null;
  }

  async setJoinRequestStatus(requestId: number, status: JoinRequestStatus) {
    await this.db.group_join_requests.update({
      where: { id: requestId },
      data: { status, decided_at: new Date() },
    });
  }
}

interface GroupRow {
  id: bigint;
  name: string;
  description: string;
  categories: string[];
  member_count: number;
  pending_request_count?: number;
  is_member?: boolean;
  is_pending?: boolean;
}

const membershipColumns = (userId: string) => Prisma.sql`
  exists (
    select 1 from public.group_members m
    where m.group_id = g.id and m.user_id = ${userId}::uuid and m.left_at is null
  ) as is_member,
  exists (
    select 1 from public.group_join_requests r
    where r.group_id = g.id and r.user_id = ${userId}::uuid and r.status = 'pending'
  ) as is_pending`;

const toGroup = (r: GroupRow) => ({
  id: Number(r.id),
  name: r.name,
  description: r.description,
  categories: r.categories,
  memberCount: r.member_count,
});

const toPreview = (r: GroupRow): GroupPreview => ({
  ...toGroup(r),
  isMember: r.is_member!,
  isPending: r.is_pending!,
});
