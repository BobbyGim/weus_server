import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GroupHeader,
  GroupPreview,
  GroupSearchResult,
  GroupSummary,
  JoinRequestStatus,
  LockedJoinRequest,
  MemberProfile,
  MemberRole,
  MyJoinRequest,
  NewGroup,
  NewPost,
  PendingJoinRequest,
  PostSummary,
  SearchParams,
} from '../domain/group';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';

type Db = PrismaService | Prisma.TransactionClient;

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
  ) {
    const rows = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        case when m.role = 'owner' then (
          select count(*)::int from public.group_join_requests r
          where r.group_id = g.id and r.status = 'pending'
        ) else 0 end as pending_request_count
      from public.group_members m
      join public.groups g on g.id = m.group_id
      where m.user_id = ${userId}::uuid
        and m.left_at is null
        and g.deleted_at is null
        and (${afterId ?? null}::bigint is null or g.id < ${afterId ?? null}::bigint)
      order by g.id desc
      limit ${limit}`;
    return rows.map((r): GroupSummary => ({
      ...toGroup(r),
      pendingRequestCount: r.pending_request_count!,
    }));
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
      throw toTriggerError(e);
    }
  }

  async searchPublicGroups(userId: string, p: SearchParams) {
    // 검색어의 \ % _ 는 글자 그대로
    const q = p.query.replace(/[\\%_]/g, (c) => `\\${c}`);
    const rows = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        false as is_member,
        exists (
          select 1 from public.group_join_requests r
          where r.group_id = g.id and r.user_id = ${userId}::uuid and r.status = 'pending'
        ) as is_pending
      from public.groups g
      where g.is_public
        and g.deleted_at is null
        and not exists (
          select 1 from public.group_members m
          where m.group_id = g.id and m.user_id = ${userId}::uuid and m.left_at is null
        )
        and (${q} = '' or lower(g.name) like '%' || ${q} || '%')
        and (${p.category ?? null}::text is null or g.categories @> array[${p.category ?? null}::text])
        and (${p.afterId ?? null}::bigint is null
          or (g.member_count, g.id) < (${p.afterCount ?? null}::int, ${p.afterId ?? null}::bigint))
      order by g.member_count desc, g.id desc
      limit ${p.limit}`;
    return rows.map(toSearchResult);
  }

  async findPreviewByCode(userId: string, inviteCode: string) {
    const [r] = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        ${membershipColumns(userId)}
      from public.groups g
      where g.invite_code = ${inviteCode} and g.deleted_at is null`;
    if (!r) return null;
    const { name, description, memberCount, isMember, isPending } =
      toSearchResult(r);
    return {
      name,
      description,
      memberCount,
      isMember,
      isPending,
    } satisfies GroupPreview;
  }

  async findPublicGroup(userId: string, groupId: number) {
    const [r] = await this.db.$queryRaw<GroupRow[]>`
      select g.id, g.name, g.description, g.categories, g.member_count,
        ${membershipColumns(userId)}
      from public.groups g
      where g.id = ${groupId} and g.is_public and g.deleted_at is null`;
    return r ? toSearchResult(r) : null;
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

  async findMemberProfiles(groupId: number) {
    // 나간 멤버, 글·댓글 작성자도 이름을 보여줘야 해서 함께 모은다
    const rows = await this.db.$queryRaw<
      { user_id: string; name: string; nickname: string; is_member: boolean }[]
    >`
      with people as (
        select m.user_id from public.group_members m where m.group_id = ${groupId}
        union
        select p.author_id from public.group_posts p where p.group_id = ${groupId}
        union
        select c.author_id from public.group_post_comments c where c.group_id = ${groupId}
      )
      select pr.id as user_id, pr.name, pr.nickname,
        exists (
          select 1 from public.group_members m
          where m.group_id = ${groupId} and m.user_id = pr.id and m.left_at is null
        ) as is_member
      from people
      join public.profiles pr on pr.id = people.user_id`;
    return rows.map((r): MemberProfile => ({
      userId: r.user_id,
      name: r.name,
      nickname: r.nickname,
      isMember: r.is_member,
    }));
  }

  async findHeader(groupId: number): Promise<GroupHeader | null> {
    const g = await this.db.groups.findUnique({
      where: { id: groupId },
      select: { name: true, categories: true, member_count: true },
    });
    return (
      g && {
        name: g.name,
        categories: g.categories,
        memberCount: g.member_count,
      }
    );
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

  async findPosts(
    groupId: number,
    userId: string,
    beforeId: number | undefined,
    limit: number,
  ) {
    const rows = await this.db.$queryRaw<
      {
        id: bigint;
        title: string;
        author_name: string | null;
        is_mine: boolean | null;
        comment_count: number;
        created_at: Date;
      }[]
    >`
      select p.id, p.title, pr.name as author_name,
        p.author_id = ${userId}::uuid as is_mine,
        (
          select count(*)::int from public.group_post_comments c
          where c.post_id = p.id and c.deleted_at is null
        ) as comment_count,
        p.created_at
      from public.group_posts p
      left join public.profiles pr on pr.id = p.author_id
      where p.group_id = ${groupId}
        and p.deleted_at is null
        and (${beforeId ?? null}::bigint is null or p.id < ${beforeId ?? null}::bigint)
      order by p.id desc
      limit ${limit}`;
    return rows.map((r): PostSummary => ({
      id: Number(r.id),
      title: r.title,
      authorName: r.author_name,
      isMine: r.is_mine ?? false,
      commentCount: r.comment_count,
      createdAt: r.created_at,
    }));
  }

  async findPostIdByClientId(userId: string, clientId: string) {
    const p = await this.db.group_posts.findFirst({
      where: { author_id: userId, client_id: clientId },
      select: { id: true },
    });
    return p ? Number(p.id) : null;
  }

  async insertPost(groupId: number, userId: string, post: NewPost) {
    try {
      const { id } = await this.db.group_posts.create({
        data: {
          group_id: groupId,
          author_id: userId,
          title: post.title,
          description: post.description,
          client_id: post.clientId,
        },
        select: { id: true },
      });
      return Number(id);
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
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

const toSearchResult = (r: GroupRow): GroupSearchResult => ({
  ...toGroup(r),
  isMember: r.is_member!,
  isPending: r.is_pending!,
});

const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** groups_check_categories 트리거의 raise exception을 도메인 에러로 */
function toTriggerError(e: unknown) {
  const message = e instanceof Error ? e.message : '';
  for (const code of ['invalid_category', 'duplicate_category'] as const) {
    if (message.includes(code)) return new GroupError(code);
  }
  return e;
}
