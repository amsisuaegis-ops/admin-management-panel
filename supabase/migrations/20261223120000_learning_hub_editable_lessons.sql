-- Expand the learning tree to support lessons as real nested groups.
-- Lessons are structural containers, like chapters, rather than completable leaves.
alter table public.learning_path_nodes
  drop constraint if exists learning_path_nodes_completion_shape;
alter table public.learning_path_nodes
  add constraint learning_path_nodes_completion_shape check (
    (node_type in ('chapter', 'section', 'lesson') and completion_mode is null and target_count is null)
    or (node_type not in ('chapter', 'section', 'lesson') and completion_mode = 'checkbox' and target_count is null)
    or (node_type not in ('chapter', 'section', 'lesson') and completion_mode = 'count' and target_count is not null)
  );

-- Editors may add and remove nodes on paths they are authorized to update.
grant delete on public.learning_path_nodes to authenticated;
drop policy if exists "learning_path_nodes_insert_editor" on public.learning_path_nodes;
create policy "learning_path_nodes_insert_editor" on public.learning_path_nodes for insert to authenticated
with check (
  (select private.has_permission('learning_paths.update'))
  and exists (select 1 from public.learning_paths lp where lp.id = learning_path_nodes.path_id)
);
drop policy if exists "learning_path_nodes_delete_editor" on public.learning_path_nodes;
create policy "learning_path_nodes_delete_editor" on public.learning_path_nodes for delete to authenticated
using ((select private.has_permission('learning_paths.update')));

-- Add a safe update RPC that preserves node IDs and refuses to remove nodes with recorded progress.

create or replace function public.create_learning_path(
  p_student_id uuid, p_title text, p_description text, p_category text,
  p_status text, p_starts_on date, p_ends_on date, p_nodes jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_path_id uuid; v_item jsonb; v_node_id uuid; v_parent_id uuid;
  v_position integer := 0; v_node_count integer;
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.create') then
    raise exception 'not_authorized';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 2 and 160
     or p_description is not null and char_length(p_description) > 2000
     or p_category not in ('academic', 'skill', 'personal', 'professional', 'language', 'other')
     or p_status not in ('draft', 'published')
     or p_starts_on is not null and p_ends_on is not null and p_ends_on < p_starts_on
     or p_nodes is null or jsonb_typeof(p_nodes) <> 'array' then raise exception 'invalid_learning_path'; end if;
  v_node_count := jsonb_array_length(p_nodes);
  if v_node_count < 1 or v_node_count > 200 then raise exception 'invalid_learning_path_nodes'; end if;
  if not exists (
    select 1 from public.students s
    where s.id = p_student_id and s.status = 'active'
      and (p_status <> 'published' or private.is_active_student_profile(s.id))
  ) then raise exception 'student_not_ready'; end if;

  insert into public.learning_paths(student_id, title, description, category, status, starts_on, ends_on, created_by)
  values (p_student_id, btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
    p_category, p_status, p_starts_on, p_ends_on, (select auth.uid()))
  returning id into v_path_id;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    v_node_id := nullif(v_item->>'id', '')::uuid;
    v_parent_id := nullif(v_item->>'parent_id', '')::uuid;
    if v_node_id is null then raise exception 'invalid_learning_node_id'; end if;
    if v_parent_id is null and v_item->>'node_type' <> 'section' then
      raise exception 'invalid_learning_node_parent'; end if;
    if v_parent_id is not null and not exists (
      select 1 from public.learning_path_nodes
      where id = v_parent_id and path_id = v_path_id and node_type in ('chapter', 'section', 'lesson')
    ) then raise exception 'invalid_learning_node_parent'; end if;
    insert into public.learning_path_nodes(
      id, path_id, parent_id, title, description, node_type, completion_mode,
      target_count, unit_label, estimated_minutes, position
    ) values (
      v_node_id, v_path_id, v_parent_id, btrim(v_item->>'title'),
      nullif(btrim(coalesce(v_item->>'description', '')), ''), v_item->>'node_type',
      nullif(v_item->>'completion_mode', ''), nullif(v_item->>'target_count', '')::integer,
      nullif(v_item->>'unit_label', ''), nullif(v_item->>'estimated_minutes', '')::integer,
      coalesce(nullif(v_item->>'position', '')::integer, v_position)
    );
    v_position := v_position + 1;
  end loop;
  return v_path_id;
end;
$$;

revoke all on function public.create_learning_path(uuid, text, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.create_learning_path(uuid, text, text, text, text, date, date, jsonb) to authenticated;

create or replace function public.update_learning_path(
  p_path_id uuid, p_title text, p_description text, p_category text,
  p_starts_on date, p_ends_on date, p_nodes jsonb
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_student_id uuid; v_status text; v_item jsonb; v_node_id uuid; v_parent_id uuid;
  v_ids uuid[] := array[]::uuid[]; v_count integer; v_position integer := 0;
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  if p_path_id is null or p_title is null or char_length(btrim(p_title)) not between 2 and 160
     or p_description is not null and char_length(p_description) > 2000
     or p_category not in ('academic', 'skill', 'personal', 'professional', 'language', 'other')
     or p_starts_on is not null and p_ends_on is not null and p_ends_on < p_starts_on
     or p_nodes is null or jsonb_typeof(p_nodes) <> 'array' then raise exception 'invalid_learning_path'; end if;
  v_count := jsonb_array_length(p_nodes);
  if v_count < 1 or v_count > 200 then raise exception 'invalid_learning_path_nodes'; end if;

  select student_id, status into v_student_id, v_status
  from public.learning_paths where id = p_path_id for update;
  if not found then raise exception 'learning_path_not_found'; end if;
  if v_status = 'archived' then raise exception 'learning_path_archived'; end if;
  if v_status = 'published' and not private.is_active_student_profile(v_student_id) then
    raise exception 'student_not_ready';
  end if;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    v_node_id := nullif(v_item->>'id', '')::uuid;
    v_parent_id := nullif(v_item->>'parent_id', '')::uuid;
    if v_node_id is null or v_node_id = any(v_ids) then raise exception 'invalid_learning_node_id'; end if;
    if exists (select 1 from public.learning_path_nodes where id = v_node_id and path_id <> p_path_id) then
      raise exception 'learning_node_belongs_to_another_path';
    end if;
    if v_parent_id is null and v_item->>'node_type' <> 'section' then
      raise exception 'invalid_learning_node_parent';
    end if;
    if v_parent_id is not null and (
      not (v_parent_id = any(v_ids))
      or not exists (
        select 1 from public.learning_path_nodes
        where id = v_parent_id and path_id = p_path_id and node_type in ('chapter', 'section', 'lesson')
      )
    ) then raise exception 'invalid_learning_node_parent'; end if;

    insert into public.learning_path_nodes(
      id, path_id, parent_id, title, description, node_type, completion_mode,
      target_count, unit_label, estimated_minutes, position
    ) values (
      v_node_id, p_path_id, v_parent_id, btrim(v_item->>'title'),
      nullif(btrim(coalesce(v_item->>'description', '')), ''), v_item->>'node_type',
      nullif(v_item->>'completion_mode', ''), nullif(v_item->>'target_count', '')::integer,
      nullif(v_item->>'unit_label', ''), nullif(v_item->>'estimated_minutes', '')::integer,
      coalesce(nullif(v_item->>'position', '')::integer, v_position)
    )
    on conflict (id) do update set
      parent_id = excluded.parent_id, title = excluded.title, description = excluded.description,
      node_type = excluded.node_type, completion_mode = excluded.completion_mode,
      target_count = excluded.target_count, unit_label = excluded.unit_label,
      estimated_minutes = excluded.estimated_minutes, position = excluded.position
    where public.learning_path_nodes.path_id = p_path_id;

    v_ids := array_append(v_ids, v_node_id);
    v_position := v_position + 1;
  end loop;

  if exists (
    select 1 from public.learning_path_nodes old_node
    join public.learning_path_progress progress on progress.node_id = old_node.id
    where old_node.path_id = p_path_id and not (old_node.id = any(v_ids))
  ) then raise exception 'learning_path_nodes_have_progress'; end if;

  delete from public.learning_path_nodes
  where path_id = p_path_id and not (id = any(v_ids));

  update public.learning_paths set
    title = btrim(p_title),
    description = nullif(btrim(coalesce(p_description, '')), ''),
    category = p_category, starts_on = p_starts_on, ends_on = p_ends_on
  where id = p_path_id;

  return true;
end;
$$;

revoke all on function public.update_learning_path(uuid, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.update_learning_path(uuid, text, text, text, date, date, jsonb) to authenticated;

-- Lesson nodes are containers; only leaf activities can receive student completion.
create or replace function public.set_learning_path_progress(
  p_node_id uuid, p_is_completed boolean, p_completed_count integer default 0,
  p_student_note text default null, p_timezone text default 'UTC'
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_student_id uuid; v_path_id uuid; v_completion_mode text; v_target_count integer;
  v_node_type text; v_starts_on date; v_ends_on date; v_today date;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_is_completed is null or p_completed_count is null or p_completed_count < 0
     or char_length(coalesce(p_student_note, '')) > 500 then raise exception 'invalid_progress'; end if;
  if p_timezone is null or char_length(p_timezone) > 100
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'invalid_timezone';
  end if;
  v_today := (pg_catalog.now() at time zone p_timezone)::date;

  select s.id, lp.id, lpn.completion_mode, lpn.target_count, lpn.node_type, lp.starts_on, lp.ends_on
    into v_student_id, v_path_id, v_completion_mode, v_target_count, v_node_type, v_starts_on, v_ends_on
  from public.learning_path_nodes lpn
  join public.learning_paths lp on lp.id = lpn.path_id
  join public.students s on s.id = lp.student_id
  join public.profiles p on p.id = s.auth_user_id and p.is_active = true
  where lpn.id = p_node_id and s.auth_user_id = (select auth.uid())
    and s.status = 'active' and lp.status = 'published' limit 1;
  if not found then raise exception 'learning_activity_not_available'; end if;
  if v_node_type in ('chapter', 'section', 'lesson') or exists (
    select 1 from public.learning_path_nodes child where child.parent_id = p_node_id
  ) then raise exception 'learning_group_not_completable'; end if;
  if (v_starts_on is not null and v_today < v_starts_on)
     or (v_ends_on is not null and v_today > v_ends_on) then raise exception 'learning_path_not_active_today'; end if;

  if v_completion_mode = 'checkbox' then
    if p_completed_count not in (0, 1) then raise exception 'invalid_progress_count'; end if;
    p_completed_count := case when p_is_completed then 1 else 0 end;
  elsif v_completion_mode = 'count' then
    if p_completed_count > v_target_count then raise exception 'progress_exceeds_target'; end if;
    p_is_completed := p_completed_count = v_target_count;
  else raise exception 'invalid_completion_mode'; end if;

  insert into public.learning_path_progress(path_id,node_id,student_id,is_completed,completed_count,student_note,completed_at,updated_at)
  values (v_path_id,p_node_id,v_student_id,p_is_completed,p_completed_count,
    nullif(btrim(coalesce(p_student_note,'')),''),case when p_is_completed then now() else null end,now())
  on conflict (node_id,student_id) do update set
    is_completed=excluded.is_completed, completed_count=excluded.completed_count,
    student_note=excluded.student_note, completed_at=excluded.completed_at, updated_at=now();
  return p_is_completed;
end;
$$;

revoke all on function public.set_learning_path_progress(uuid, boolean, integer, text, text) from public, anon;
grant execute on function public.set_learning_path_progress(uuid, boolean, integer, text, text) to authenticated;
