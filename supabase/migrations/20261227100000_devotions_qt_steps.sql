-- QT를 5단계(기도 - 읽기 - 관찰 - 묵상 - 적용)로: 기도·관찰 칸을 더한다.
-- 읽기는 본문(passage)을 읽는 단계라 따로 칸을 두지 않는다.
-- 칼럼마다 어떤 글(QT/PBS)에서 언제 쓰는지 설명을 단다.
begin;

alter table public.devotions
  add column prayer text check (length(prayer) <= 5000),
  add column observation text check (length(observation) <= 5000);

comment on table public.devotions is 'QT·PBS 한 편. type으로 나누고, 그 type이 쓰지 않는 내용 칸은 null로 둔다';

comment on column public.devotions.id is '글 번호';
comment on column public.devotions.user_id is '쓴 회원 (profiles.id). 회원이 탈퇴하면 글도 지워진다';
comment on column public.devotions.client_id is '앱이 작성 화면을 처음 열 때 만드는 uuid. 같은 요청을 다시 보내도(재시도) 글이 한 편만 생기게 한다';
comment on column public.devotions.type is 'qt(매일 큐티) 또는 pbs(주간 PBS). 처음 정하면 바꾸지 않는다';
comment on column public.devotions.passage is 'QT·PBS 공통: 본문 성경 구절 (예: 로마서 8:1-11). QT 2단계 "읽기"는 이 본문을 읽는 단계다';
comment on column public.devotions.visibility is 'QT·PBS 공통: 공개 범위. private(본인만, 기본), group(같은 그룹 멤버), public(로그인한 모든 회원)';
comment on column public.devotions.completed_at is 'QT·PBS 공통: 저장 버튼을 처음 누른 시각. null이면 자동 저장만 된 작성 중인 글. 오늘 QT·이번 주 PBS를 했는지는 이 시각으로 센다';
comment on column public.devotions.created_at is 'QT·PBS 공통: 처음 만든 시각 (작성 화면에서 첫 저장 때)';
comment on column public.devotions.updated_at is 'QT·PBS 공통: 마지막으로 고친 시각 (자동 저장 포함, set_updated_at 트리거가 채운다)';
comment on column public.devotions.deleted_at is 'QT·PBS 공통: 지운 시각. null이면 살아 있는 글. 값이 있으면 목록·상세·오늘 QT·이번 주 PBS 어디에도 나오지 않는다';

comment on column public.devotions.prayer is 'QT 1단계 기도: 말씀을 읽기 전에 드리는 기도. PBS에서는 null';
comment on column public.devotions.observation is 'QT 3단계 관찰: 본문에서 보이는 사실(누가, 무엇을, 어떻게). PBS에서는 null';
comment on column public.devotions.meditation is 'QT 4단계 묵상: 본문이 나에게 하시는 말씀. PBS에서는 null';
comment on column public.devotions.application is 'QT 5단계 적용: 오늘 삶에서 실천할 것. PBS에서는 null';

comment on column public.devotions.paragraphs is 'PBS 1 문단 나누기: 본문을 내용에 따라 나눈 것. QT에서는 null';
comment on column public.devotions.summary is 'PBS 2 한 줄 요약: 본문 전체를 한 문장으로. QT에서는 null';
comment on column public.devotions.belief is 'PBS 3 믿어야 할 것: 본문이 말하는 하나님·진리. QT에서는 null';
comment on column public.devotions.praise is 'PBS 4 감사 찬양: 본문으로 감사하고 찬양할 것. QT에서는 null';
comment on column public.devotions.repentance is 'PBS 5 회개: 본문에 비추어 돌이킬 것. QT에서는 null';
comment on column public.devotions.petition is 'PBS 6 간구: 본문으로 구하는 기도. QT에서는 null';
comment on column public.devotions.action is 'PBS 7 즉시 취해야 할 것: 바로 실천할 행동. QT에서는 null';

commit;
