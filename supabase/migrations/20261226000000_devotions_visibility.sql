-- QT·PBS 공개 범위: private(본인만), group(같은 그룹 멤버), public(로그인한 모든 회원).
-- 지금까지의 글은 본인만 보던 기록이라 private로 둔다.
begin;

alter table public.devotions
  add column visibility text not null default 'private'
  check (visibility in ('private', 'group', 'public'));

comment on column public.devotions.visibility is '공개 범위: private(본인만), group(같은 그룹 멤버), public(전체)';

commit;
