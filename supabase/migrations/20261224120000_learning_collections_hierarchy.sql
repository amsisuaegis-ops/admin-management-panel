-- Align the reusable learning library with the collection -> course -> chapter -> episode model.
-- Existing collection editors must be able to add nodes as well as update them.
drop policy if exists "learning_roadmap_nodes_create_manager" on public.learning_roadmap_nodes;
create policy "learning_roadmap_nodes_create_manager" on public.learning_roadmap_nodes
for insert to authenticated
with check (
  (
    (select private.has_permission('learning_paths.create'))
    or (select private.has_permission('learning_paths.update'))
  )
  and exists (
    select 1 from public.learning_roadmaps r
     where r.id = learning_roadmap_nodes.roadmap_id
  )
);

-- A collection, course, or chapter may be saved before its children are added.
-- Existing node IDs are retained when a collection is edited.

create or replace function public.save_learning_roadmap(
  p_roadmap_id uuid,
  p_name text,
  p_description text,
  p_nodes jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_item jsonb;
  v_node_id uuid;
  v_parent_id uuid;
  v_type text;
  v_position integer := 0;
  v_count integer;
  v_keep_ids uuid[] := array[]::uuid[];
  v_rows integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  if p_roadmap_id is null and not private.has_permission('learning_paths.create') then
    raise exception 'not_authorized';
  elsif p_roadmap_id is not null and not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;

  if p_name is null
     or char_length(btrim(p_name)) not between 2 and 120
     or char_length(coalesce(p_description, '')) > 1500
     or p_nodes is null
     or jsonb_typeof(p_nodes) <> 'array' then
    raise exception 'invalid_learning_collection';
  end if;

  v_count := jsonb_array_length(p_nodes);
  if v_count > 2000 then
    raise exception 'invalid_learning_collection_nodes';
  end if;

  if p_roadmap_id is null then
    insert into public.learning_roadmaps(name, description, created_by)
    values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), (select auth.uid()))
    returning id into v_id;
  else
    update public.learning_roadmaps
       set name = btrim(p_name),
           description = nullif(btrim(coalesce(p_description, '')), '')
     where id = p_roadmap_id
       and status = 'active'
    returning id into v_id;

    if v_id is null then
      raise exception 'learning_roadmap_not_found';
    end if;
  end if;

  for v_item in
    select value from jsonb_array_elements(p_nodes)
  loop
    v_node_id := nullif(v_item->>'id', '')::uuid;
    v_parent_id := nullif(v_item->>'parent_id', '')::uuid;
    v_type := v_item->>'node_type';

    if v_node_id is null
       or v_node_id = any(v_keep_ids)
       or v_type is null
       or v_type not in ('course', 'chapter', 'lesson')
       or char_length(btrim(coalesce(v_item->>'title', ''))) not between 1 and 180
       or char_length(coalesce(v_item->>'description', '')) > 1500 then
      raise exception 'invalid_learning_roadmap_node';
    end if;

    if v_type = 'course' and v_parent_id is not null then
      raise exception 'invalid_learning_roadmap_hierarchy';
    elsif v_type = 'chapter' and (
      v_parent_id is null
      or not exists (
        select 1
          from public.learning_roadmap_nodes n
         where n.id = v_parent_id
           and n.roadmap_id = v_id
           and n.node_type = 'course'
      )
    ) then
      raise exception 'invalid_learning_roadmap_hierarchy';
    elsif v_type = 'lesson' and (
      v_parent_id is null
      or not exists (
        select 1
          from public.learning_roadmap_nodes n
         where n.id = v_parent_id
           and n.roadmap_id = v_id
           and n.node_type = 'chapter'
      )
    ) then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;

    insert into public.learning_roadmap_nodes(
      id, roadmap_id, parent_id, title, description, node_type, position, estimated_minutes
    ) values (
      v_node_id,
      v_id,
      v_parent_id,
      btrim(v_item->>'title'),
      nullif(btrim(coalesce(v_item->>'description', '')), ''),
      v_type,
      v_position,
      nullif(v_item->>'estimated_minutes', '')::integer
    )
    on conflict (id) do update set
      parent_id = excluded.parent_id,
      title = excluded.title,
      description = excluded.description,
      node_type = excluded.node_type,
      position = excluded.position,
      estimated_minutes = excluded.estimated_minutes
    where learning_roadmap_nodes.roadmap_id = v_id;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'learning_roadmap_node_belongs_to_another_roadmap';
    end if;

    v_keep_ids := array_append(v_keep_ids, v_node_id);
    v_position := v_position + 1;
  end loop;

  -- Remove only nodes omitted from the submitted tree; retained IDs and their references survive.
  delete from public.learning_roadmap_nodes
   where roadmap_id = v_id
     and not (id = any(v_keep_ids));

  return v_id;
end;
$$;

comment on table public.learning_roadmaps is
  'Reusable educational collections, independent from student-assigned learning paths.';
comment on table public.learning_roadmap_nodes is
  'Hierarchical collection content: course -> chapter -> episode (stored as legacy node_type lesson).';

-- Convert the one known placeholder library record into the user's intended starter collection.
-- This runs only when the exact temporary placeholder structure is still present.
do $$
declare
  v_collection_id uuid;
  v_course_ids uuid[];
  v_new_course_id uuid;
  v_next_position integer;
begin
  select r.id
    into v_collection_id
    from public.learning_roadmaps r
   where r.name = 'Plan 1'
     and r.status = 'active'
     and not exists (
       select 1 from public.learning_roadmaps other
        where lower(btrim(other.name)) = lower('LEARNING HUB')
     );

  if v_collection_id is null then
    return;
  end if;

  select array_agg(n.id order by n.position)
    into v_course_ids
    from public.learning_roadmap_nodes n
   where n.roadmap_id = v_collection_id
     and n.node_type = 'course';

  if coalesce(array_length(v_course_ids, 1), 0) <> 2
     or (select count(*) from public.learning_roadmap_nodes where roadmap_id = v_collection_id) <> 5
     or (select count(*) from public.learning_roadmap_nodes where roadmap_id = v_collection_id and node_type = 'chapter' and title = 'فصل ۱') <> 2
     or (select count(*) from public.learning_roadmap_nodes where roadmap_id = v_collection_id and node_type = 'chapter' and parent_id = v_course_ids[1]) <> 1
     or (select count(*) from public.learning_roadmap_nodes where roadmap_id = v_collection_id and node_type = 'chapter' and parent_id = v_course_ids[2]) <> 1
     or (select count(*) from public.learning_roadmap_nodes where roadmap_id = v_collection_id and node_type = 'lesson' and title = 'درس ۱') <> 1
     or (select count(*) from public.learning_roadmap_nodes l
          join public.learning_roadmap_nodes c on c.id = l.parent_id
         where l.roadmap_id = v_collection_id
           and l.node_type = 'lesson'
           and l.title = 'درس ۱'
           and c.node_type = 'chapter'
           and c.parent_id = v_course_ids[1]) <> 1
     or (select title from public.learning_roadmap_nodes where id = v_course_ids[1]) <> 'دوره جدید'
     or (select title from public.learning_roadmap_nodes where id = v_course_ids[2]) <> 'دوره ۲' then
    return;
  end if;

  update public.learning_roadmaps
     set name = 'LEARNING HUB'
   where id = v_collection_id;

  update public.learning_roadmap_nodes set title = 'Network+' where id = v_course_ids[1];
  update public.learning_roadmap_nodes set title = 'Linux' where id = v_course_ids[2];

  -- The generic "درس ۱" was an auto-generated placeholder, not authored lesson content.
  delete from public.learning_roadmap_nodes
   where roadmap_id = v_collection_id
     and node_type = 'lesson'
     and title = 'درس ۱';

  select coalesce(max(position), -1) + 1
    into v_next_position
    from public.learning_roadmap_nodes
   where roadmap_id = v_collection_id;

  insert into public.learning_roadmap_nodes(
    roadmap_id, parent_id, title, node_type, position
  ) values (
    v_collection_id, null, 'Plan 1', 'course', v_next_position
  ) returning id into v_new_course_id;

  insert into public.learning_roadmap_nodes(
    roadmap_id, parent_id, title, node_type, position
  ) values (
    v_collection_id, v_new_course_id, 'فصل ۱', 'chapter', v_next_position + 1
  );
end;
$$;


-- Student-assigned learning paths need a dedicated completable episode type.
-- The master collection's legacy "lesson" nodes are mapped to this leaf type on assignment.
alter table public.learning_path_nodes
  drop constraint if exists learning_path_nodes_node_type_check;
alter table public.learning_path_nodes
  add constraint learning_path_nodes_node_type_check
  check (node_type in ('chapter', 'section', 'video', 'lesson', 'episode', 'task', 'practice', 'reading', 'project', 'milestone'));

alter table public.learning_path_nodes
  drop constraint if exists learning_path_nodes_completion_shape;
alter table public.learning_path_nodes
  add constraint learning_path_nodes_completion_shape check (
    (node_type in ('chapter', 'section', 'lesson') and completion_mode is null and target_count is null)
    or (node_type not in ('chapter', 'section', 'lesson') and completion_mode = 'checkbox' and target_count is null)
    or (node_type not in ('chapter', 'section', 'lesson') and completion_mode = 'count' and target_count is not null)
  );

comment on column public.learning_path_nodes.node_type is
  'Node type; episode is a completable leaf, while lesson remains a structural group.';
