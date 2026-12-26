-- 성경 본문: 성경전서 개역한글판 (대한성서공회), 저작재산권 만료(Public Domain)
-- 본문은 원문 그대로 둔다 (동일성유지권). 데이터는 github.com/crizin/bible-db data/krv/krv_holybible.jsonl 에서 적재
begin;

create table public.bible_books (
  id smallint primary key check (id between 1 and 66), -- 1 창세기 … 66 요한계시록
  code text not null unique,                            -- GEN, EXO, …
  name text not null
);

create table public.bible_verses (
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse smallint not null check (verse > 0),
  text text not null,
  primary key (book_id, chapter, verse)
);

commit;
