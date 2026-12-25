-- Versioned, manager-approved reusable learning roadmaps with progress-preserving student sync.
-- This migration is additive; it does not mutate existing student progress or deploy itself.

create table public.learning_roadmap_revisions (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.learning_roadmaps(id) on delete restrict,
  revision_number integer not null check (revision_number > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'array'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text check (description is null or char_length(description) <= 1500),
  created_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  constraint learning_roadmap_revisions_number_unique unique (roadmap_id, revision_number)
);
create unique index learning_roadmap_one_pending_revision_uidx
  on public.learning_roadmap_revisions(roadmap_id) where status = 'pending';
create index learning_roadmap_revisions_queue_idx
  on public.learning_roadmap_revisions(status, created_at desc);

alter table public.learning_paths
  add column source_roadmap_id uuid references public.learning_roadmaps(id) on delete set null,
  add column source_roadmap_revision_id uuid references public.learning_roadmap_revisions(id) on delete set null;

alter table public.learning_path_nodes
  add column source_roadmap_node_id uuid,
  add column is_archived boolean not null default false;

alter table public.learning_roadmap_nodes
  add column is_archived boolean not null default false;

create unique index learning_path_nodes_source_map_uidx
  on public.learning_path_nodes(path_id, source_roadmap_node_id)
  where source_roadmap_node_id is not null;
create index learning_paths_source_roadmap_idx
  on public.learning_paths(source_roadmap_id, status);

alter table public.learning_roadmap_revisions enable row level security;
create policy "learning_roadmap_revisions_read_manager"
  on public.learning_roadmap_revisions for select to authenticated
  using ((select private.has_permission('learning_paths.read')));
revoke all on public.learning_roadmap_revisions from anon, authenticated;
grant select on public.learning_roadmap_revisions to authenticated;

-- Preserve a baseline snapshot for every existing library item. Existing assignments
-- are intentionally not auto-linked: ambiguous legacy mappings must never be guessed.
insert into public.learning_roadmap_revisions(
  roadmap_id, revision_number, status, snapshot, name, description, created_by, reviewed_at
)
select
  r.id,
  1,
  'approved',
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'parent_id', n.parent_id, 'title', n.title,
      'description', n.description, 'node_type', n.node_type,
      'estimated_minutes', n.estimated_minutes, 'position', n.position
    ) order by n.position, n.created_at)
    from public.learning_roadmap_nodes n
    where n.roadmap_id = r.id
  ), '[]'::jsonb),
  r.name, r.description, r.created_by, now()
from public.learning_roadmaps r
where not exists (
  select 1 from public.learning_roadmap_revisions rev where rev.roadmap_id = r.id
);

-- Link legacy student assignments only when the entire tree matches one master
-- collection uniquely by exact normalized title, node type, and parent relation.
-- Ambiguous, customized, or partial matches are deliberately left unlinked.
do $$
declare
  v_path record;
  v_source record;
  v_mapping jsonb;
  v_parent_path_id uuid;
  v_path_node_id uuid;
  v_matches uuid[];
  v_path_count integer;
  v_source_count integer;
  v_valid boolean;
begin
  for v_path in
    select lp.id as path_id, r.id as roadmap_id, rev.id as revision_id
      from public.learning_paths lp
      join public.learning_roadmaps r
        on lower(btrim(r.name)) = lower(btrim(lp.title))
       and r.status = 'active'
      join lateral (
        select id from public.learning_roadmap_revisions
         where roadmap_id = r.id and status = 'approved'
         order by revision_number desc limit 1
      ) rev on true
     where lp.source_roadmap_id is null
  loop
    select count(*) into v_path_count
      from public.learning_path_nodes where path_id = v_path.path_id;
    select count(*) into v_source_count
      from public.learning_roadmap_nodes
     where roadmap_id = v_path.roadmap_id and not is_archived;
    if v_path_count <> v_source_count or v_source_count = 0 then
      continue;
    end if;

    v_mapping := '{}'::jsonb;
    v_valid := true;
    for v_source in
      select * from public.learning_roadmap_nodes
       where roadmap_id = v_path.roadmap_id and not is_archived
       order by position, created_at
    loop
      v_parent_path_id := null;
      if v_source.parent_id is not null then
        v_parent_path_id := nullif(v_mapping->>v_source.parent_id::text, '')::uuid;
        if v_parent_path_id is null then
          v_valid := false;
          exit;
        end if;
      end if;

      select array_agg(n.id) into v_matches
        from public.learning_path_nodes n
       where n.path_id = v_path.path_id
         and lower(btrim(n.title)) = lower(btrim(v_source.title))
         and n.node_type = case v_source.node_type
           when 'course' then 'section'
           when 'chapter' then 'chapter'
           else 'episode'
         end
         and n.parent_id is not distinct from v_parent_path_id
         and coalesce(n.description, '') = coalesce(v_source.description, '')
         and n.estimated_minutes is not distinct from v_source.estimated_minutes
         and n.position = v_source.position
         and n.completion_mode is not distinct from case
           when v_source.node_type = 'lesson' then 'checkbox' else null end
         and n.target_count is null
         and not n.is_archived;

      if coalesce(cardinality(v_matches), 0) <> 1 then
        v_valid := false;
        exit;
      end if;
      v_path_node_id := v_matches[1];
      v_mapping := v_mapping || jsonb_build_object(v_source.id::text, v_path_node_id);
    end loop;

    if not v_valid then
      continue;
    end if;

    update public.learning_paths
       set source_roadmap_id = v_path.roadmap_id,
           source_roadmap_revision_id = v_path.revision_id
     where id = v_path.path_id;

    for v_source in
      select * from public.learning_roadmap_nodes
       where roadmap_id = v_path.roadmap_id and not is_archived
    loop
      update public.learning_path_nodes
         set source_roadmap_node_id = (v_mapping->>v_source.id::text)::uuid
       where id = (v_mapping->>v_source.id::text)::uuid
         and path_id = v_path.path_id;
    end loop;
  end loop;
end;
$$;

create or replace function public.submit_learning_roadmap_revision(
  p_roadmap_id uuid,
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
    select id into v_roadmap_id
      from public.learning_roadmaps
     where id = p_roadmap_id and status = 'active'
     for update;
    if not found then raise exception 'learning_roadmap_not_found'; end if;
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

create or replace function public.approve_learning_roadmap_revision(p_revision_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision public.learning_roadmap_revisions%rowtype;
  v_item jsonb;
  v_path record;
  v_source_id uuid;
  v_parent_source_id uuid;
  v_path_node_id uuid;
  v_parent_path_node_id uuid;
  v_node_type text;
  v_completion_mode text;
  v_target integer;
  v_added integer := 0;
  v_updated integer := 0;
  v_archived integer := 0;
  v_rows integer := 0;
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  select * into v_revision
    from public.learning_roadmap_revisions
   where id = p_revision_id
   for update;
  if not found or v_revision.status <> 'pending' then raise exception 'learning_roadmap_revision_not_pending'; end if;
  perform 1 from public.learning_roadmaps where id = v_revision.roadmap_id and status = 'active' for update;
  if not found then raise exception 'learning_roadmap_not_found'; end if;

  -- Upsert the master tree in parent-before-child order. Omitted source nodes are archived,
  -- never deleted, so historical references remain valid.
  for v_item in
      select item.value
        from jsonb_array_elements(v_revision.snapshot) with ordinality as item(value, ordinal)
       order by item.ordinal
  loop
    v_source_id := (v_item->>'id')::uuid;
    v_parent_source_id := nullif(v_item->>'parent_id', '')::uuid;
    insert into public.learning_roadmap_nodes(
      id, roadmap_id, parent_id, title, description, node_type, position, estimated_minutes, is_archived
    ) values (
      v_source_id, v_revision.roadmap_id, v_parent_source_id,
      btrim(v_item->>'title'), nullif(btrim(coalesce(v_item->>'description', '')), ''),
      v_item->>'node_type', coalesce(nullif(v_item->>'position', '')::integer, 0),
      nullif(v_item->>'estimated_minutes', '')::integer, false
    )
    on conflict (id) do update set
      parent_id = excluded.parent_id, title = excluded.title, description = excluded.description,
      node_type = excluded.node_type, position = excluded.position,
      estimated_minutes = excluded.estimated_minutes, is_archived = false
    where learning_roadmap_nodes.roadmap_id = v_revision.roadmap_id;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then raise exception 'learning_roadmap_node_belongs_to_another_roadmap'; end if;
  end loop;

  update public.learning_roadmap_nodes n
     set is_archived = true
   where n.roadmap_id = v_revision.roadmap_id
     and not exists (
       select 1 from jsonb_array_elements(v_revision.snapshot) x
        where (x->>'id')::uuid = n.id
     );

  update public.learning_roadmaps
     set name = v_revision.name, description = v_revision.description
   where id = v_revision.roadmap_id;

  -- Synchronize only paths explicitly linked to this roadmap. Unlinked legacy paths
  -- remain untouched rather than attempting unsafe title-based matching.
  for v_path in
    select lp.id, lp.student_id
      from public.learning_paths lp
     where lp.source_roadmap_id = v_revision.roadmap_id
     for update
  loop
    for v_item in
      select item.value
        from jsonb_array_elements(v_revision.snapshot) with ordinality as item(value, ordinal)
       order by item.ordinal
  loop
      v_source_id := (v_item->>'id')::uuid;
      v_parent_source_id := nullif(v_item->>'parent_id', '')::uuid;
      v_node_type := case v_item->>'node_type'
        when 'course' then 'section' when 'chapter' then 'chapter' else 'episode' end;
      v_completion_mode := case when v_node_type in ('section','chapter') then null else 'checkbox' end;
      v_target := null;

      select id into v_path_node_id
        from public.learning_path_nodes
       where path_id = v_path.id and source_roadmap_node_id = v_source_id
       for update;

      v_parent_path_node_id := null;
      if v_parent_source_id is not null then
        select id into v_parent_path_node_id
          from public.learning_path_nodes
         where path_id = v_path.id and source_roadmap_node_id = v_parent_source_id;
        if v_parent_path_node_id is null then raise exception 'learning_roadmap_sync_parent_missing'; end if;
      end if;

      if v_path_node_id is null then
        insert into public.learning_path_nodes(
          path_id, parent_id, title, description, node_type, completion_mode,
          target_count, estimated_minutes, position, source_roadmap_node_id, is_archived
        ) values (
          v_path.id, v_parent_path_node_id, btrim(v_item->>'title'),
          nullif(btrim(coalesce(v_item->>'description', '')), ''),
          v_node_type, v_completion_mode, v_target,
          nullif(v_item->>'estimated_minutes', '')::integer,
          coalesce(nullif(v_item->>'position', '')::integer, 0), v_source_id, false
        ) returning id into v_path_node_id;
        v_added := v_added + 1;
      else
        update public.learning_path_nodes
           set parent_id = v_parent_path_node_id,
               title = btrim(v_item->>'title'),
               description = nullif(btrim(coalesce(v_item->>'description', '')), ''),
               node_type = case when exists (select 1 from public.learning_path_progress p where p.node_id = v_path_node_id) then node_type else v_node_type end,
               completion_mode = case when exists (select 1 from public.learning_path_progress p where p.node_id = v_path_node_id) then completion_mode else v_completion_mode end,
               target_count = case when exists (select 1 from public.learning_path_progress p where p.node_id = v_path_node_id) then target_count else v_target end,
               estimated_minutes = nullif(v_item->>'estimated_minutes', '')::integer,
               position = coalesce(nullif(v_item->>'position', '')::integer, 0),
               is_archived = false
         where id = v_path_node_id and path_id = v_path.id;
        v_updated := v_updated + 1;
      end if;
    end loop;

    update public.learning_path_nodes n
       set is_archived = true
     where n.path_id = v_path.id
       and n.source_roadmap_node_id is not null
       and not exists (
         select 1 from jsonb_array_elements(v_revision.snapshot) x
          where (x->>'id')::uuid = n.source_roadmap_node_id
       );
    get diagnostics v_rows = row_count;
    v_archived := v_archived + v_rows;
    update public.learning_paths
       set source_roadmap_revision_id = v_revision.id
     where id = v_path.id;
  end loop;

  update public.learning_roadmap_revisions
     set status = 'approved', reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = v_revision.id;

  return jsonb_build_object(
    'roadmap_id', v_revision.roadmap_id,
    'revision_id', v_revision.id,
    'synced_paths', (select count(*) from public.learning_paths where source_roadmap_id = v_revision.roadmap_id),
    'nodes_added', v_added,
    'nodes_updated', v_updated,
    'nodes_archived', v_archived
  );
end;
$$;

create or replace function public.reject_learning_roadmap_revision(p_revision_id uuid, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  if char_length(coalesce(p_note, '')) > 1000 then raise exception 'invalid_review_note'; end if;
  update public.learning_roadmap_revisions
     set status = 'rejected', reviewed_by = (select auth.uid()),
         reviewed_at = now(), review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_revision_id and status = 'pending';
  return found;
end;
$$;

revoke all on function public.submit_learning_roadmap_revision(uuid, text, text, jsonb) from public, anon;
revoke all on function public.approve_learning_roadmap_revision(uuid) from public, anon;
revoke all on function public.reject_learning_roadmap_revision(uuid, text) from public, anon;
grant execute on function public.submit_learning_roadmap_revision(uuid, text, text, jsonb) to authenticated;
grant execute on function public.approve_learning_roadmap_revision(uuid) to authenticated;
grant execute on function public.reject_learning_roadmap_revision(uuid, text) to authenticated;

comment on table public.learning_roadmap_revisions is
  'Immutable proposed snapshots of reusable learning roadmaps; only manager approval publishes a revision.';


-- Create a student assignment with a stable source-node map in the same transaction.
create or replace function public.create_learning_path_from_roadmap(
  p_student_id uuid, p_title text, p_description text, p_category text,
  p_status text, p_starts_on date, p_ends_on date, p_nodes jsonb, p_source_roadmap_id uuid
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path_id uuid;
  v_revision_id uuid;
  v_item jsonb;
  v_source_id uuid;
begin
  if p_source_roadmap_id is null then raise exception 'invalid_source_roadmap'; end if;
  select id into v_revision_id
    from public.learning_roadmap_revisions
   where roadmap_id = p_source_roadmap_id and status = 'approved'
   order by revision_number desc limit 1;
  if v_revision_id is null then raise exception 'learning_roadmap_not_approved'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_nodes) item
     where nullif(item->>'source_roadmap_node_id', '') is not null
       and not exists (
         select 1 from public.learning_roadmap_nodes source
          where source.id = (item->>'source_roadmap_node_id')::uuid
            and source.roadmap_id = p_source_roadmap_id and not source.is_archived
       )
  ) or (
    select count(*) <> count(distinct item->>'source_roadmap_node_id')
      from jsonb_array_elements(p_nodes) item
     where nullif(item->>'source_roadmap_node_id', '') is not null
  ) then raise exception 'invalid_learning_roadmap_source_mapping'; end if;

  v_path_id := public.create_learning_path(
    p_student_id, p_title, p_description, p_category, p_status,
    p_starts_on, p_ends_on, p_nodes
  );

  update public.learning_paths
     set source_roadmap_id = p_source_roadmap_id,
         source_roadmap_revision_id = v_revision_id
   where id = v_path_id;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    v_source_id := nullif(v_item->>'source_roadmap_node_id', '')::uuid;
    if v_source_id is not null then
      update public.learning_path_nodes
         set source_roadmap_node_id = v_source_id
       where id = (v_item->>'id')::uuid and path_id = v_path_id;
      if not found then raise exception 'learning_roadmap_sync_node_missing'; end if;
    end if;
  end loop;

  return v_path_id;
end;
$$;
revoke all on function public.create_learning_path_from_roadmap(uuid, text, text, text, text, date, date, jsonb, uuid) from public, anon;
grant execute on function public.create_learning_path_from_roadmap(uuid, text, text, text, text, date, date, jsonb, uuid) to authenticated;
