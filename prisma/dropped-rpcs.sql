-- Supabase RPCs dropped 2026-12-05T11:34:17.230Z after moving to Nest. Run this file to restore them.

CREATE OR REPLACE FUNCTION public.approve_join_request(p_request_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  req record;
begin
  select group_id, user_id, status into req from public.group_join_requests
  where id = p_request_id
  for update;

  if not found or not public.is_group_owner(req.group_id) then
    raise exception 'request_not_found';
  end if;

  if req.status = 'approved' then
    return;
  end if;

  if req.status <> 'pending' then
    raise exception 'request_already_decided';
  end if;

  update public.group_join_requests
  set status = 'approved', decided_at = now()
  where id = p_request_id;

  insert into public.group_members (group_id, user_id)
  values (req.group_id, req.user_id)
  on conflict (group_id, user_id) do update
  set role = 'member', joined_at = now(), left_at = null, removed_by = null
  where public.group_members.left_at is not null;
end;
$function$;
grant execute on function approve_join_request(bigint) to authenticated;
grant execute on function approve_join_request(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.cancel_join_request(p_request_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  current_status text;
begin
  select status into current_status from public.group_join_requests
  where id = p_request_id and user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  if current_status = 'cancelled' then
    return;
  end if;

  if current_status <> 'pending' then
    raise exception 'request_already_decided';
  end if;

  update public.group_join_requests
  set status = 'cancelled', decided_at = now()
  where id = p_request_id;
end;
$function$;
grant execute on function cancel_join_request(bigint) to authenticated;
grant execute on function cancel_join_request(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.cancel_join_request_for_group(p_group_id bigint)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update public.group_join_requests
  set status = 'cancelled', decided_at = now()
  where group_id = p_group_id
    and user_id = (select auth.uid())
    and status = 'pending';
$function$;
grant execute on function cancel_join_request_for_group(bigint) to authenticated;
grant execute on function cancel_join_request_for_group(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.create_comment(p_post_id bigint, p_parent_id bigint, p_content text, p_client_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  new_id bigint;
begin
  insert into public.group_post_comments (group_id, post_id, parent_id, content, client_id)
  select p.group_id, p.id, p_parent_id, p_content, p_client_id
  from public.group_posts p
  where p.id = p_post_id
  on conflict (author_id, client_id) do nothing
  returning id into new_id;

  if new_id is null then
    select id into new_id from public.group_post_comments
    where author_id = (select auth.uid()) and client_id = p_client_id;
  end if;

  if new_id is null then
    raise exception 'post_not_found';
  end if;

  return new_id;
end;
$function$;
grant execute on function create_comment(bigint,bigint,text,uuid) to authenticated;
grant execute on function create_comment(bigint,bigint,text,uuid) to postgres;

CREATE OR REPLACE FUNCTION public.create_group(p_name text, p_description text, p_client_id uuid, p_is_public boolean DEFAULT true, p_categories text[] DEFAULT '{}'::text[])
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  new_id bigint;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  loop
    select id into new_id from public.groups
    where created_by = uid and client_id = p_client_id;

    if found then
      return new_id;
    end if;

    begin
      insert into public.groups (
        name, description, invite_code, created_by, client_id, is_public, categories
      )
      values (
        p_name,
        coalesce(p_description, ''),
        upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
        uid,
        p_client_id,
        coalesce(p_is_public, true),
        coalesce(p_categories, '{}')
      )
      returning id into new_id;

      exit;
    exception when unique_violation then
      -- 초대 코드가 겹쳤거나 같은 요청이 동시에 들어왔다 → 다시 확인하고 재시도
      null;
    end;
  end loop;

  insert into public.group_members (group_id, user_id, role)
  values (new_id, uid, 'owner');

  return new_id;
end;
$function$;
grant execute on function create_group(text,text,uuid,boolean,text[]) to authenticated;
grant execute on function create_group(text,text,uuid,boolean,text[]) to postgres;

CREATE OR REPLACE FUNCTION public.create_join_request(p_group_id bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  rid bigint;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if public.is_group_member(p_group_id) then
    raise exception 'already_member';
  end if;

  insert into public.group_join_requests (group_id, user_id)
  values (p_group_id, uid)
  on conflict (group_id, user_id) where status = 'pending' do nothing
  returning id into rid;

  if rid is null then
    select id into rid from public.group_join_requests
    where group_id = p_group_id and user_id = uid and status = 'pending';
  end if;

  return rid;
end;
$function$;
grant execute on function create_join_request(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.create_post(p_group_id bigint, p_title text, p_description text, p_client_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  new_id bigint;
begin
  insert into public.group_posts (group_id, title, description, client_id)
  values (p_group_id, p_title, p_description, p_client_id)
  on conflict (author_id, client_id) do nothing
  returning id into new_id;

  if new_id is null then
    select id into new_id from public.group_posts
    where author_id = (select auth.uid()) and client_id = p_client_id;
  end if;

  return new_id;
end;
$function$;
grant execute on function create_post(bigint,text,text,uuid) to authenticated;
grant execute on function create_post(bigint,text,text,uuid) to postgres;

CREATE OR REPLACE FUNCTION public.delete_comment(p_comment_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.group_post_comments c
  set deleted_at = coalesce(c.deleted_at, now()), content = ''
  where c.id = p_comment_id
    and (c.author_id = (select auth.uid()) or public.is_group_owner(c.group_id));

  if not found then
    raise exception 'comment_not_found';
  end if;
end;
$function$;
grant execute on function delete_comment(bigint) to authenticated;
grant execute on function delete_comment(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.delete_group_schedule(p_schedule_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.group_schedules s
  set deleted_at = coalesce(s.deleted_at, now())
  where s.id = p_schedule_id
    and public.is_group_member(s.group_id)
    and (s.author_id = (select auth.uid()) or public.is_group_owner(s.group_id));

  if not found then
    raise exception 'schedule_not_found';
  end if;
end;
$function$;
grant execute on function delete_group_schedule(bigint) to authenticated;
grant execute on function delete_group_schedule(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.delete_post(p_post_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.group_posts p
  set deleted_at = coalesce(p.deleted_at, now())
  where p.id = p_post_id
    and (p.author_id = (select auth.uid()) or public.is_group_owner(p.group_id));

  if not found then
    raise exception 'post_not_found';
  end if;
end;
$function$;
grant execute on function delete_post(bigint) to authenticated;
grant execute on function delete_post(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.group_home(p_group_id bigint, p_before_id bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'not_group_member';
  end if;

  return jsonb_build_object(
    'group',
    case when p_before_id is null then (
      select jsonb_build_object(
        'name', g.name,
        'categories', g.categories,
        'member_count', g.member_count
      )
      from public.groups g
      where g.id = p_group_id
    ) end,
    'posts',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'title', t.title,
          'author_name', t.author_name,
          'is_mine', t.is_mine,
          'comment_count', t.comment_count,
          'created_at', t.created_at
        )
        order by t.id desc
      )
      from (
        select
          p.id,
          p.title,
          pr.name as author_name,
          p.author_id = me as is_mine,
          (
            select count(*)::int
            from public.group_post_comments c
            where c.post_id = p.id and c.deleted_at is null
          ) as comment_count,
          p.created_at
        from public.group_posts p
        left join public.profiles pr on pr.id = p.author_id
        where p.group_id = p_group_id
          and p.deleted_at is null
          and (p_before_id is null or p.id < p_before_id)
        order by p.id desc
        limit least(greatest(coalesce(p_limit, 20), 1), 50)
      ) t
    ), '[]'::jsonb)
  );
end;
$function$;
grant execute on function group_home(bigint,bigint,integer) to authenticated;
grant execute on function group_home(bigint,bigint,integer) to postgres;

CREATE OR REPLACE FUNCTION public.group_member_profiles(p_group_id bigint)
 RETURNS TABLE(user_id uuid, name text, nickname text, is_member boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with people as (
    select m.user_id from public.group_members m where m.group_id = p_group_id
    union
    select p.author_id from public.group_posts p where p.group_id = p_group_id
    union
    select c.author_id from public.group_post_comments c where c.group_id = p_group_id
  )
  select pr.id, pr.name, pr.nickname,
    exists (
      select 1 from public.group_members m
      where m.group_id = p_group_id and m.user_id = pr.id and m.left_at is null
    )
  from people
  join public.profiles pr on pr.id = people.user_id
  where public.is_group_member(p_group_id);
$function$;
grant execute on function group_member_profiles(bigint) to authenticated;
grant execute on function group_member_profiles(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.leave_group(p_group_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  my_role text;
begin
  -- 같은 그룹의 수락·나가기가 동시에 돌지 않게 그룹 행을 잠근다
  perform 1 from public.groups where id = p_group_id for update;

  select role into my_role from public.group_members
  where group_id = p_group_id and user_id = uid and left_at is null;

  if not found then
    return;
  end if;

  if my_role = 'owner' then
    if exists (
      select 1 from public.group_members
      where group_id = p_group_id and user_id <> uid and left_at is null
    ) then
      raise exception 'owner_has_members';
    end if;

    update public.groups set deleted_at = now() where id = p_group_id;
  end if;

  update public.group_members set left_at = now()
  where group_id = p_group_id and user_id = uid;
end;
$function$;
grant execute on function leave_group(bigint) to authenticated;
grant execute on function leave_group(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.my_group_schedules(p_from date, p_to date)
 RETURNS TABLE(id bigint, group_id bigint, group_name text, title text, description text, start_date date, end_date date, can_edit boolean, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    s.id,
    s.group_id,
    g.name,
    s.title,
    s.description,
    s.start_date,
    s.end_date,
    s.author_id = (select auth.uid()) or m.role = 'owner',
    s.created_at,
    s.updated_at
  from public.group_members m
  join public.groups g on g.id = m.group_id
  join public.group_schedules s on s.group_id = m.group_id
  where m.user_id = (select auth.uid())
    and m.left_at is null
    and g.deleted_at is null
    and s.deleted_at is null
    and s.start_date <= p_to
    and s.end_date >= p_from
  order by s.start_date, s.id;
$function$;
grant execute on function my_group_schedules(date,date) to authenticated;
grant execute on function my_group_schedules(date,date) to postgres;

CREATE OR REPLACE FUNCTION public.my_groups(p_after_id bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 20)
 RETURNS TABLE(id bigint, name text, description text, categories text[], member_count integer, pending_request_count integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.id, g.name, g.description, g.categories, g.member_count,
    case when m.role = 'owner' then (
      select count(*)::int from public.group_join_requests r
      where r.group_id = g.id and r.status = 'pending'
    ) else 0 end
  from public.group_members m
  join public.groups g on g.id = m.group_id
  where m.user_id = (select auth.uid())
    and m.left_at is null
    and g.deleted_at is null
    and (p_after_id is null or g.id < p_after_id)
  order by g.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$function$;
grant execute on function my_groups(bigint,integer) to authenticated;
grant execute on function my_groups(bigint,integer) to postgres;

CREATE OR REPLACE FUNCTION public.my_join_requests()
 RETURNS TABLE(id bigint, group_name text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id, g.name, r.created_at
  from public.group_join_requests r
  join public.groups g on g.id = r.group_id
  where r.user_id = (select auth.uid())
    and r.status = 'pending'
    and g.deleted_at is null
  order by r.created_at desc;
$function$;
grant execute on function my_join_requests() to authenticated;
grant execute on function my_join_requests() to postgres;

CREATE OR REPLACE FUNCTION public.pending_join_requests(p_group_id bigint)
 RETURNS TABLE(id bigint, name text, nickname text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id, p.name, p.nickname, r.created_at
  from public.group_join_requests r
  join public.profiles p on p.id = r.user_id
  where r.group_id = p_group_id
    and r.status = 'pending'
    and public.is_group_owner(p_group_id)
  order by r.created_at;
$function$;
grant execute on function pending_join_requests(bigint) to authenticated;
grant execute on function pending_join_requests(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.preview_group(p_code text)
 RETURNS TABLE(name text, description text, member_count bigint, is_member boolean, is_pending boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.name, g.description, g.member_count::bigint,
    public.is_group_member(g.id),
    exists (
      select 1 from public.group_join_requests r
      where r.group_id = g.id and r.user_id = (select auth.uid()) and r.status = 'pending'
    )
  from public.groups g
  where g.invite_code = upper(trim(p_code))
    and g.deleted_at is null
    and (select auth.uid()) is not null;
$function$;
grant execute on function preview_group(text) to authenticated;
grant execute on function preview_group(text) to postgres;

CREATE OR REPLACE FUNCTION public.preview_public_group(p_group_id bigint)
 RETURNS TABLE(id bigint, name text, description text, categories text[], member_count integer, is_member boolean, is_pending boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.id, g.name, g.description, g.categories, g.member_count,
    public.is_group_member(g.id),
    exists (
      select 1 from public.group_join_requests r
      where r.group_id = g.id and r.user_id = (select auth.uid()) and r.status = 'pending'
    )
  from public.groups g
  where g.id = p_group_id
    and g.is_public
    and g.deleted_at is null
    and (select auth.uid()) is not null;
$function$;
grant execute on function preview_public_group(bigint) to authenticated;
grant execute on function preview_public_group(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.reject_join_request(p_request_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  req record;
begin
  select group_id, status into req from public.group_join_requests
  where id = p_request_id
  for update;

  if not found or not public.is_group_owner(req.group_id) then
    raise exception 'request_not_found';
  end if;

  if req.status = 'rejected' then
    return;
  end if;

  if req.status <> 'pending' then
    raise exception 'request_already_decided';
  end if;

  update public.group_join_requests
  set status = 'rejected', decided_at = now()
  where id = p_request_id;
end;
$function$;
grant execute on function reject_join_request(bigint) to authenticated;
grant execute on function reject_join_request(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.remove_group_member(p_group_id bigint, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_group_owner(p_group_id) then
    raise exception 'not_owner';
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception 'cannot_remove_self';
  end if;

  update public.group_members
  set left_at = now(), removed_by = (select auth.uid())
  where group_id = p_group_id and user_id = p_user_id and left_at is null;
end;
$function$;
grant execute on function remove_group_member(bigint,uuid) to authenticated;
grant execute on function remove_group_member(bigint,uuid) to postgres;

CREATE OR REPLACE FUNCTION public.request_join(p_code text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  gid bigint;
begin
  select id into gid from public.groups
  where invite_code = upper(trim(p_code)) and deleted_at is null;

  if not found then
    raise exception 'group_not_found';
  end if;

  return public.create_join_request(gid);
end;
$function$;
grant execute on function request_join(text) to authenticated;
grant execute on function request_join(text) to postgres;

CREATE OR REPLACE FUNCTION public.request_join_public(p_group_id bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (
    select 1 from public.groups
    where id = p_group_id and is_public and deleted_at is null
  ) then
    raise exception 'group_not_found';
  end if;

  return public.create_join_request(p_group_id);
end;
$function$;
grant execute on function request_join_public(bigint) to authenticated;
grant execute on function request_join_public(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.search_groups(p_query text DEFAULT ''::text, p_category text DEFAULT NULL::text, p_after_count integer DEFAULT NULL::integer, p_after_id bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 20)
 RETURNS TABLE(id bigint, name text, description text, categories text[], member_count integer, is_member boolean, is_pending boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  q text := lower(trim(coalesce(p_query, '')));
  lim int := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if uid is null then
    return;
  end if;

  -- 검색어의 \ % _ 는 글자 그대로
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');

  return query
  select g.id, g.name, g.description, g.categories, g.member_count,
    false,
    exists (
      select 1 from public.group_join_requests r
      where r.group_id = g.id and r.user_id = uid and r.status = 'pending'
    )
  from public.groups g
  where g.is_public
    and g.deleted_at is null
    -- 내가 멤버인 그룹은 뺀다 (group_members PK (group_id, user_id)로 찾는다)
    and not exists (
      select 1 from public.group_members m
      where m.group_id = g.id and m.user_id = uid and m.left_at is null
    )
    and (q = '' or lower(g.name) like '%' || q || '%')
    and (p_category is null or g.categories @> array[p_category])
    and (p_after_id is null or (g.member_count, g.id) < (p_after_count, p_after_id))
  order by g.member_count desc, g.id desc
  limit lim;
end;
$function$;
grant execute on function search_groups(text,text,integer,bigint,integer) to authenticated;
grant execute on function search_groups(text,text,integer,bigint,integer) to postgres;

-- RLS helpers + the policies that used them, dropped 2026-12-05T11:39:47.824Z. Restore functions first, then policies.

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.left_at is null
      and g.deleted_at is null
  );
$function$;
grant execute on function is_group_member(bigint) to authenticated;
grant execute on function is_group_member(bigint) to postgres;

CREATE OR REPLACE FUNCTION public.is_group_owner(p_group_id bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
      and m.left_at is null
      and g.deleted_at is null
  );
$function$;
grant execute on function is_group_owner(bigint) to authenticated;
grant execute on function is_group_owner(bigint) to postgres;

create policy "read own or owned requests" on public.group_join_requests as PERMISSIVE for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR is_group_owner(group_id)));
create policy "members read members" on public.group_members as PERMISSIVE for SELECT to authenticated using (((left_at IS NULL) AND is_group_member(group_id)));
create policy "members read comments" on public.group_post_comments as PERMISSIVE for SELECT to authenticated using (is_group_member(group_id));
create policy "members write comments" on public.group_post_comments as PERMISSIVE for INSERT to authenticated with check (((author_id = ( SELECT auth.uid() AS uid)) AND is_group_member(group_id)));
create policy "members read posts" on public.group_posts as PERMISSIVE for SELECT to authenticated using (((deleted_at IS NULL) AND is_group_member(group_id)));
create policy "members write posts" on public.group_posts as PERMISSIVE for INSERT to authenticated with check (((author_id = ( SELECT auth.uid() AS uid)) AND is_group_member(group_id)));
create policy "author or owner edits schedules" on public.group_schedules as PERMISSIVE for UPDATE to authenticated using (((deleted_at IS NULL) AND is_group_member(group_id) AND ((author_id = ( SELECT auth.uid() AS uid)) OR is_group_owner(group_id))));
create policy "members add schedules" on public.group_schedules as PERMISSIVE for INSERT to authenticated with check (((author_id = ( SELECT auth.uid() AS uid)) AND is_group_member(group_id)));
create policy "members read schedules" on public.group_schedules as PERMISSIVE for SELECT to authenticated using (((deleted_at IS NULL) AND is_group_member(group_id)));
create policy "members read groups" on public.groups as PERMISSIVE for SELECT to authenticated using (is_group_member(id));
create policy "owner updates group" on public.groups as PERMISSIVE for UPDATE to authenticated using (is_group_owner(id)) with check (is_group_owner(id));
