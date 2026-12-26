-- 배너를 지워도 행을 남기고 지운 시각만 적는다. 수정에서 deleted_at을 비우면 삭제 취소.
begin;

alter table public.banners add column deleted_at timestamptz;

comment on column public.banners.deleted_at is '지운 시각. null이면 살아 있는 배너';

commit;
