-- Optimistic concurrency guards for manager-authored learning tree updates.
-- This migration changes only RPC contracts; it does not mutate existing learning content or progress.
-- Existing editor snapshots must match the current persisted version at the transactional write boundary.

drop function if exists public.update_learning_path(uuid, text, text, text, date, date, jsonb);

create function public.update_learning_path(
  p_path_id uuid, p_title text, p_description text, p_category text,
  p_starts_on date, p_ends_on date, p_nodes jsonb, p_expected_updated_at timestamptz
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_student_id uuid; v_status text; v_updated_at timestamptz; v_item jsonb; v_node_id uuid; v_parent_id uuid;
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

  select student_id, status, updated_at into v_student_id, v_status, v_updated_at
  from public.learning_paths where id = p_path_id for update;
  if not found then raise exception 'learning_path_not_found'; end if;
  if p_expected_updated_at is null or p_expected_updated_at is distinct from v_updated_at then
    raise exception 'learning_path_stale_version';
  end if;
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
    where old_node.path_id = p_path_id and not old_node.is_archived and not (old_node.id = any(v_ids))
  ) then raise exception 'learning_path_nodes_have_progress'; end if;

  delete from public.learning_path_nodes
  where path_id = p_path_id and not is_archived and not (id = any(v_ids));

  update public.learning_paths set
    title = btrim(p_title),
    description = nullif(btrim(coalesce(p_description, '')), ''),
    category = p_category, starts_on = p_starts_on, ends_on = p_ends_on
  where id = p_path_id;

  return true;
end;
$$;

revoke all on function public.update_learning_path(uuid, text, text, text, date, date, jsonb, timestamptz) from public, anon;
grant execute on function public.update_learning_path(uuid, text, text, text, date, date, jsonb, timestamptz) to authenticated;



drop function if exists public.submit_learning_roadmap_revision(uuid, text, text, jsonb);

create function public.submit_learning_roadmap_revision(
  p_roadmap_id uuid,
  p_expected_revision_id uuid,
  p_name text,
  p_description text,
  p_nodes jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roadmap_id uuid;
  v_revision_id uuid;
  v_revision_number integer;
  v_current_revision_id uuid;
  v_item jsonb;
  v_seen uuid[] := array[]::uuid[];
  v_type text;
  v_parent uuid;
  v_title text;
  v_minutes integer;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_roadmap_id is null then
    if not private.has_permission('learning_paths.create') then raise exception 'not_authorized'; end if;
  elsif not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120
     or char_length(coalesce(p_description, '')) > 1500
     or p_nodes is null or jsonb_typeof(p_nodes) <> 'array'
     or jsonb_array_length(p_nodes) < 2 or jsonb_array_length(p_nodes) > 2000 then
    raise exception 'invalid_learning_roadmap_revision';
  end if;

  if p_roadmap_id is null then
    insert into public.learning_roadmaps(name, description, created_by)
    values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), (select auth.uid()))
    returning id into v_roadmap_id;
  else
    -- Approval locks the pending revision before locking its roadmap. Acquire
    -- that same revision lock first here, so submission cannot hold the roadmap
    -- while waiting on an approval that is waiting for the roadmap.
    perform 1
      from public.learning_roadmap_revisions
     where roadmap_id = p_roadmap_id and status = 'pending'
     for update;
    if found then raise exception 'learning_roadmap_pending_revision_exists'; end if;

    select id into v_roadmap_id
      from public.learning_roadmaps
     where id = p_roadmap_id and status = 'active'
     for update;
    if not found then raise exception 'learning_roadmap_not_found'; end if;
    select id into v_current_revision_id
      from public.learning_roadmap_revisions
     where roadmap_id = v_roadmap_id and status = 'approved'
     order by revision_number desc limit 1;
    if v_current_revision_id is distinct from p_expected_revision_id then
      raise exception 'learning_roadmap_stale_revision';
    end if;
  end if;
  if p_roadmap_id is null and p_expected_revision_id is not null then
    raise exception 'learning_roadmap_stale_revision';
  end if;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    if nullif(v_item->>'id', '') is null then raise exception 'invalid_learning_roadmap_node'; end if;
    if (v_item->>'id')::uuid = any(v_seen) then raise exception 'duplicate_learning_roadmap_node'; end if;
    v_seen := array_append(v_seen, (v_item->>'id')::uuid);
    v_type := v_item->>'node_type';
    v_parent := nullif(v_item->>'parent_id', '')::uuid;
    v_title := btrim(coalesce(v_item->>'title', ''));
    v_minutes := nullif(v_item->>'estimated_minutes', '')::integer;
    if v_type not in ('course', 'chapter', 'lesson')
       or char_length(v_title) not between 1 and 180
       or char_length(coalesce(v_item->>'description', '')) > 1500
       or (v_minutes is not null and v_minutes not between 1 and 100000) then
      raise exception 'invalid_learning_roadmap_node';
    end if;
    if (v_type = 'course' and v_parent is not null)
       or (v_type = 'chapter' and (v_parent is null or not exists (
          select 1 from jsonb_array_elements(p_nodes) parent
           where (parent->>'id')::uuid = v_parent and parent->>'node_type' = 'course'
             and (parent->>'id')::uuid = any(v_seen)
       )))
       or (v_type = 'lesson' and (v_parent is null or not exists (
          select 1 from jsonb_array_elements(p_nodes) parent
           where (parent->>'id')::uuid = v_parent and parent->>'node_type' = 'chapter'
             and (parent->>'id')::uuid = any(v_seen)
       ))) then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;
  end loop;

  if not exists (select 1 from jsonb_array_elements(p_nodes) x where x->>'node_type' = 'course') or exists (select 1 from jsonb_array_elements(p_nodes) course where course->>'node_type' = 'course' and not exists (select 1 from jsonb_array_elements(p_nodes) chapter where chapter->>'node_type' = 'chapter' and chapter->>'parent_id' = course->>'id')) then raise exception 'learning_roadmap_requires_course_chapter'; end if;

  select coalesce(max(revision_number), 0) + 1 into v_revision_number
    from public.learning_roadmap_revisions where roadmap_id = v_roadmap_id;
  insert into public.learning_roadmap_revisions(
    roadmap_id, revision_number, status, snapshot, name, description, created_by
  ) values (
    v_roadmap_id, v_revision_number, 'pending', p_nodes,
    btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), (select auth.uid())
  ) returning id into v_revision_id;
  return v_revision_id;
end;
$$;


revoke all on function public.submit_learning_roadmap_revision(uuid, uuid, text, text, jsonb) from public, anon;
grant execute on function public.submit_learning_roadmap_revision(uuid, uuid, text, text, jsonb) to authenticated;
