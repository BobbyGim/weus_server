-- 관리자가 정하는 기간별 PBS 본문. 앱은 오늘이 기간 안에 드는 한 편을 읽는다.
begin;

create table public.pbs_weeks (
  id bigint generated always as identity primary key,
  start_date date not null,
  end_date date not null,
  book_id smallint not null,
  start_chapter smallint not null,
  start_verse smallint not null,
  end_chapter smallint not null,
  end_verse smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pbs_weeks_date_order check (end_date >= start_date),
  constraint pbs_weeks_verse_order check ((start_chapter, start_verse) <= (end_chapter, end_verse)),
  -- 성경에 있는 절만 (권도 이걸로 확인된다)
  constraint pbs_weeks_start_verse_fkey foreign key (book_id, start_chapter, start_verse)
    references public.bible_verses (book_id, chapter, verse),
  constraint pbs_weeks_end_verse_fkey foreign key (book_id, end_chapter, end_verse)
    references public.bible_verses (book_id, chapter, verse),
  -- 기간이 겹치면 안 된다 (오늘의 PBS는 항상 하나). 날짜 조회도 이 인덱스를 쓴다
  constraint pbs_weeks_no_overlap exclude using gist (
    daterange(start_date, end_date, '[]') with &&
  )
);

comment on table public.pbs_weeks is '기간별 PBS 본문 (관리자가 정함)';
comment on column public.pbs_weeks.start_date is '시작일 (포함, 한국 날짜)';
comment on column public.pbs_weeks.end_date is '종료일 (포함, 한국 날짜)';
comment on column public.pbs_weeks.book_id is '권 (bible_books.id)';

-- Nest(postgres 롤)만 쓴다. 정책이 없어 REST 직접 접근은 막힌다
alter table public.pbs_weeks enable row level security;

create trigger set_updated_at before update on public.pbs_weeks
  for each row execute function public.set_updated_at();

commit;
