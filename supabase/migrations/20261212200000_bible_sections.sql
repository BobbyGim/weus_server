-- 성경 단락 소제목: Berean Standard Bible(Public Domain)의 소제목을 한국어로 직접 옮긴 것
-- (대한성서공회 개역개정판의 소제목이 아니다). 그 절 바로 위에 붙는다
begin;

create table public.bible_sections (
  id int primary key,                 -- 성경 전체에서의 순서. 같은 절에 소제목이 여럿이면 이 순서로
  book_id smallint not null,
  chapter smallint not null,
  verse smallint not null,
  level smallint not null check (level in (1, 2)), -- 1 큰 단락, 2 그 안의 작은 단락 (창세기 1장 "첫째 날" 등)
  title text not null,
  foreign key (book_id, chapter, verse) references public.bible_verses (book_id, chapter, verse)
);

create index bible_sections_book_id_chapter_idx on public.bible_sections (book_id, chapter);

commit;
