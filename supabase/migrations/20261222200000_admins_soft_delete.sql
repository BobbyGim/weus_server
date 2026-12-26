-- 관리자 권한을 빼도 행을 지우지 않고 뺀 시각·사람을 남긴다.
-- 다시 승인하면 같은 행의 revoked_*를 비운다 (회원당 한 행).
begin;

alter table public.admins add column revoked_at timestamptz;
alter table public.admins add column revoked_by uuid references public.profiles (id) on delete set null;

comment on column public.admins.revoked_at is '권한을 뺀 시각. null이면 지금 관리자';
comment on column public.admins.revoked_by is '권한을 뺀 관리자';

commit;
