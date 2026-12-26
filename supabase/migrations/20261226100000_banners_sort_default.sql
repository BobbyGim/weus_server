-- 배너 순서 기본값 9: 순서를 안 정한 배너는 정해 둔 배너(1~8)보다 뒤에, 같은 순서끼리는 최근 생성 순.
begin;

alter table public.banners alter column sort_order set default 9;

comment on column public.banners.sort_order is '작을수록 앞. 기본 9, 같으면 최근 생성 순';

commit;
