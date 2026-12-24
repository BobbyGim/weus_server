import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Admin, AdminDetail, AdminRequest } from '../domain/admin.entity';
import { AdminRepository } from '../domain/admin.repository';

@Injectable()
export class PrismaAdminRepository extends AdminRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async isAdmin(userId: string) {
    // 권한을 빼면 바로 막혀야 해서 캐시하지 않는다
    const row = await this.db.admins.findFirst({
      where: { user_id: userId, revoked_at: null },
      select: { user_id: true },
    });
    return row !== null;
  }

  list() {
    return this.db.$queryRaw<Admin[]>`
      select a.user_id::text as "userId", p.name, p.email, a.created_at as "createdAt"
      from admins a
      join profiles p on p.id = a.user_id
      where a.revoked_at is null
      order by a.created_at`;
  }

  async find(userId: string) {
    const [row] = await this.db.$queryRaw<AdminDetail[]>`
      select a.user_id::text as "userId", p.name, p.email, p.nickname,
             a.created_at as "createdAt",
             case when ap.id is null then null
                  else json_build_object('userId', ap.id, 'name', ap.name) end as "approvedBy",
             (select max(r.created_at) from admin_requests r
              where r.user_id = a.user_id and r.status = 'approved') as "requestedAt"
      from admins a
      join profiles p on p.id = a.user_id
      left join profiles ap on ap.id = a.created_by
      where a.user_id = ${userId}::uuid and a.revoked_at is null`;
    return row ?? null;
  }

  async revoke(userId: string, revokedBy: string) {
    // 지우지 않고 뺀 시각·사람을 남긴다 (다시 승인하면 approve가 비운다)
    const { count } = await this.db.admins.updateMany({
      where: { user_id: userId, revoked_at: null },
      data: { revoked_at: new Date(), revoked_by: revokedBy },
    });
    return count > 0;
  }

  async request(userId: string) {
    const [r] = await this.db.$queryRaw<{ alreadyAdmin: boolean }[]>`
      with adm as (
        select 1 from admins where user_id = ${userId}::uuid and revoked_at is null
      ),
      ins as (
        insert into admin_requests (user_id)
        select ${userId}::uuid where not exists (select 1 from adm)
        on conflict (user_id) where status = 'pending' do nothing
      )
      select exists (select 1 from adm) as "alreadyAdmin"`;
    return r;
  }

  pendingRequests() {
    return this.db.$queryRaw<AdminRequest[]>`
      select r.id::int, r.user_id::text as "userId", p.name, p.email,
             r.created_at as "createdAt"
      from admin_requests r
      join profiles p on p.id = r.user_id
      where r.status = 'pending'
      order by r.created_at`;
  }

  async approve(requestId: number, approvedBy: string) {
    // 요청 상태 변경과 admins 추가를 한 문장으로 (둘 중 하나만 되는 일이 없다)
    const [r] = await this.db.$queryRaw<{ approved: boolean }[]>`
      with req as (
        update admin_requests
        set status = 'approved', decided_by = ${approvedBy}::uuid, decided_at = now()
        where id = ${requestId} and status = 'pending'
        returning user_id
      ),
      ins as (
        insert into admins (user_id, created_by)
        select user_id, ${approvedBy}::uuid from req
        -- 예전에 권한을 뺀 회원이면 그 행의 뺀 기록만 비운다
        on conflict (user_id) do update set revoked_at = null, revoked_by = null
        where admins.revoked_at is not null
      )
      select exists (select 1 from req) as approved`;
    return r.approved;
  }
}
