-- PBS를 7개 항목으로: 문단 나누기·한 줄 요약·믿어야 할 것·감사 찬양·회개·간구·즉시 취해야 할 것.
-- 관찰·해석(observation·interpretation)은 없앤다. 적용(application)은 QT만 쓴다.
-- 글을 지우면 행은 남기고 deleted_at만 적는다.
begin;

alter table public.devotions
  drop column observation,
  drop column interpretation,
  add column paragraphs text check (length(paragraphs) <= 5000),
  add column summary text check (length(summary) <= 5000),
  add column belief text check (length(belief) <= 5000),
  add column praise text check (length(praise) <= 5000),
  add column repentance text check (length(repentance) <= 5000),
  add column petition text check (length(petition) <= 5000),
  add column action text check (length(action) <= 5000),
  add column deleted_at timestamptz;

comment on column public.devotions.application is 'QT: 적용';
comment on column public.devotions.paragraphs is 'PBS 1: 문단 나누기';
comment on column public.devotions.summary is 'PBS 2: 한 줄 요약';
comment on column public.devotions.belief is 'PBS 3: 믿어야 할 것';
comment on column public.devotions.praise is 'PBS 4: 감사 찬양';
comment on column public.devotions.repentance is 'PBS 5: 회개';
comment on column public.devotions.petition is 'PBS 6: 간구';
comment on column public.devotions.action is 'PBS 7: 즉시 취해야 할 것';
comment on column public.devotions.deleted_at is '지운 시각. null이면 살아 있는 글';

commit;
