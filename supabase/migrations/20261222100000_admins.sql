-- 관리자 권한. 관리자도 앱 회원과 같은 계정이고, admins에 있으면 관리자 API를 쓸 수 있다.
-- 회원이 어드민 페이지에서 권한을 요청하고(admin_requests), 관리자가 승인하면 admins에 들어간다.
begin;

create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.admins is '관리자 권한 (회원 계정에 붙는다)';
comment on column public.admins.created_by is '승인한 관리자. 첫 관리자는 null';

create table public.admin_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  decided_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check ((status = 'pending') = (decided_at is null))
);

comment on table public.admin_requests is '관리자 권한 요청';
comment on column public.admin_requests.decided_by is '승인한 관리자';

-- 한 회원의 대기 중 요청은 하나 (다시 요청해도 늘지 않는다). 대기 목록 조회도 이 인덱스를 쓴다
create unique index admin_requests_pending_user_idx
  on public.admin_requests (user_id) where status = 'pending';

-- Nest(postgres 롤)만 쓴다. 정책이 없어 REST 직접 접근은 막힌다
alter table public.admins enable row level security;
alter table public.admin_requests enable row level security;

commit;
