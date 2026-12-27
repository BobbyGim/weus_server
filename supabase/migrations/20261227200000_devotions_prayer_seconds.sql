-- QT 1단계 기도는 글이 아니라 기도한 시간이다: prayer_sessions.seconds처럼 일시정지를 뺀 누적 초로 센다.
begin;

alter table public.devotions
  drop column prayer,
  add column prayer_seconds integer check (prayer_seconds between 0 and 86400);

comment on column public.devotions.prayer_seconds is 'QT 1단계 기도: 앱 타이머로 잰 기도 시간, 일시정지를 뺀 누적 초 (prayer_sessions.seconds와 같은 방식, 최대 24시간). 재는 동안 자동 저장으로 덮어쓴다. 기도를 안 했으면 null, PBS에서는 null';

commit;
