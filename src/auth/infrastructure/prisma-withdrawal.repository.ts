import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WithdrawalRepository } from '../domain/withdrawal.repository';

/**
 * Supabase Auth 테이블(auth.users)을 직접 고친다 (SUPABASE_SECRET_KEY 없이도 되게).
 * 탈퇴 기록은 auth.users.raw_app_meta_data의 withdrawn_at·withdrawn_email에 둔다 (사용자가 못 바꾸는 칸).
 */
@Injectable()
export class PrismaWithdrawalRepository extends WithdrawalRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  async withdraw(userId: string): Promise<void> {
    // 이메일 유니크(auth.users, profiles)를 비켜 가는 자리표시 이메일
    const placeholder = `${userId}@withdrawn.invalid`;
    await this.db.$transaction(async (tx) => {
      const updated = await tx.$executeRaw`
        update auth.users set
          email = ${placeholder},
          banned_until = '2999-12-31',
          raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
            || jsonb_build_object('withdrawn_at', now(), 'withdrawn_email', email)
        where id = ${userId}::uuid
          and not coalesce(raw_app_meta_data, '{}'::jsonb) ? 'withdrawn_at'`;
      if (updated === 0) return;
      // Supabase는 가입할 때 identities.email(identity_data의 email)로도 중복을 찾는다. 여기도 비켜야 같은 이메일로 다시 가입된다
      await tx.$executeRaw`
        update auth.identities
        set identity_data = identity_data || jsonb_build_object('email', ${placeholder}::text)
        where user_id = ${userId}::uuid`;
      await tx.$executeRaw`update public.profiles set email = ${placeholder} where id = ${userId}::uuid`;
      // 세션을 지우면 refreshToken도 함께 지워진다. 남은 accessToken은 만료까지 유효하다
      await tx.$executeRaw`delete from auth.sessions where user_id = ${userId}::uuid`;
      await tx.$executeRaw`delete from auth.refresh_tokens where user_id = ${userId}`;
    });
  }

  async withdrewSince(email: string, since: Date): Promise<boolean> {
    // shortcut: raw_app_meta_data에 인덱스가 없어 auth.users 전체를 훑는다, 사용자가 수십만 명이 되면 탈퇴 테이블로 옮긴다
    const [row] = await this.db.$queryRaw<{ found: boolean }[]>`
      select exists (
        select 1 from auth.users
        where raw_app_meta_data ->> 'withdrawn_email' = ${email}
          and (raw_app_meta_data ->> 'withdrawn_at')::timestamptz > ${since}
      ) as found`;
    return row.found;
  }

  async anonymizeWithdrawnBefore(before: Date): Promise<number> {
    // 한 문장이라 원자적이다. withdrawn_email을 지우니 같은 계정은 다시 잡히지 않는다
    const [row] = await this.db.$queryRaw<{ n: number }[]>`
      with target as (
        select id from auth.users
        where raw_app_meta_data ? 'withdrawn_email'
          and (raw_app_meta_data ->> 'withdrawn_at')::timestamptz <= ${before}
        for update skip locked
      ), u as (
        update auth.users set
          raw_app_meta_data = (raw_app_meta_data - 'withdrawn_email')
            || jsonb_build_object('anonymized_at', now()),
          raw_user_meta_data = '{}'::jsonb,
          phone = null
        where id in (select id from target)
      ), i as (
        update auth.identities set
          identity_data = jsonb_build_object('sub', user_id::text, 'email', user_id::text || '@withdrawn.invalid')
        where user_id in (select id from target)
      ), p as (
        -- 닉네임은 유니크·2~20자라 id로 만든다
        update public.profiles set
          name = '탈퇴한 사용자',
          nickname = '탈퇴' || left(replace(id::text, '-', ''), 18)
        where id in (select id from target)
      )
      select count(*)::int as n from target`;
    return row.n;
  }
}
