-- 빠진 인덱스 두 개
begin;

-- 외래 키에 인덱스가 없어 그룹을 지울 때 댓글 전체를 훑는다
create index if not exists group_post_comments_group_id_idx
  on public.group_post_comments (group_id);

-- 기도 기간 합계(GET /me/prayers/summary): 사용자 한 명의 기록을 updated_at 범위로 거른다
create index if not exists prayer_sessions_user_id_updated_at_idx
  on public.prayer_sessions (user_id, updated_at);

commit;
