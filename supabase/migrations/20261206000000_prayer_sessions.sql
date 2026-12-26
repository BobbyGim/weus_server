-- 기도 시간 기록. 앱이 재는 동안 몇 초마다 누적 초를 보내 덮어쓴다 (멈춤 없이 앱을 꺼도 마지막 값이 남는다).
begin;

create table public.prayer_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  seconds integer not null default 0 check (seconds between 0 and 86400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

comment on table public.prayer_sessions is '기도 한 번(타이머 시작~초기화)의 누적 시간';
comment on column public.prayer_sessions.client_id is '앱이 기도 한 번마다 만드는 uuid';
comment on column public.prayer_sessions.seconds is '일시정지 시간을 뺀 누적 초 (한 번에 최대 24시간)';

-- Nest(postgres 롤)만 쓴다. 정책이 없어 REST 직접 접근은 막힌다
alter table public.prayer_sessions enable row level security;

create trigger set_updated_at before update on public.prayer_sessions
  for each row execute function public.set_updated_at();

commit;
