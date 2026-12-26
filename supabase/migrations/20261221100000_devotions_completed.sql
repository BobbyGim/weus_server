-- QT·PBS를 다 쓰고 저장 버튼을 눌렀는지. 쓰는 동안 자동 저장으로 먼저 기록이 생겨서, null이면 아직 작성 중.
begin;

alter table public.devotions add column completed_at timestamptz;

comment on column public.devotions.completed_at is '저장 버튼을 누른 시각. null이면 작성 중 (자동 저장만 됨)';

-- 자동 저장 전(저장 버튼으로만 기록이 생기던 때)의 기록은 다 쓴 글이다.
update public.devotions set completed_at = created_at
where created_at < '2026-12-21 13:45:00+00';

commit;
