-- QT·PBS 기록. 한 테이블에 type으로 나눠, 목록 화면(QT/PBS 탭)이 type으로 걸러 읽는다.
begin;

create table public.devotions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  type text not null check (type in ('qt', 'pbs')),
  passage text not null check (length(btrim(passage)) between 1 and 200),
  meditation text check (length(meditation) <= 5000),
  observation text check (length(observation) <= 5000),
  interpretation text check (length(interpretation) <= 5000),
  application text check (length(application) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

comment on table public.devotions is 'QT·PBS 한 편';
comment on column public.devotions.client_id is '앱이 작성 화면을 열 때 만드는 uuid (재시도해도 한 편만)';
comment on column public.devotions.passage is '본문 (성경 구절)';
comment on column public.devotions.meditation is 'QT: 묵상';
comment on column public.devotions.observation is 'PBS: 관찰';
comment on column public.devotions.interpretation is 'PBS: 해석';
comment on column public.devotions.application is 'QT·PBS: 적용';

-- 내 QT·PBS 목록 (최신 순, 커서)
create index devotions_user_type_id_idx on public.devotions (user_id, type, id desc);

-- Nest(postgres 롤)만 쓴다. 정책이 없어 REST 직접 접근은 막힌다
alter table public.devotions enable row level security;

create trigger set_updated_at before update on public.devotions
  for each row execute function public.set_updated_at();

commit;
