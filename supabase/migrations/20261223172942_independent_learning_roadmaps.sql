-- Independent reusable learning roadmaps, separate from student-assigned learning_paths.
create table public.learning_roadmaps (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text check (description is null or char_length(description) <= 1500),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_roadmaps_id_unique unique (id)
);
create unique index learning_roadmaps_name_lower_uidx on public.learning_roadmaps (lower(btrim(name)));
create index learning_roadmaps_status_created_idx on public.learning_roadmaps(status, created_at desc);
create trigger learning_roadmaps_set_updated_at before update on public.learning_roadmaps
for each row execute function private.set_updated_at();

create table public.learning_roadmap_nodes (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.learning_roadmaps(id) on delete cascade,
  parent_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  description text check (description is null or char_length(description) <= 1500),
  node_type text not null check (node_type in ('course', 'chapter', 'lesson')),
  position integer not null default 0 check (position >= 0),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_roadmap_nodes_id_roadmap_unique unique (id, roadmap_id),
  constraint learning_roadmap_nodes_parent_same_roadmap_fk
    foreign key (parent_id, roadmap_id)
    references public.learning_roadmap_nodes(id, roadmap_id) on delete cascade,
  constraint learning_roadmap_nodes_shape check (
    (node_type = 'course' and parent_id is null)
    or (node_type = 'chapter' and parent_id is not null)
    or (node_type = 'lesson' and parent_id is not null)
  )
);
create index learning_roadmap_nodes_tree_idx
  on public.learning_roadmap_nodes(roadmap_id, parent_id, position);
create trigger learning_roadmap_nodes_set_updated_at before update on public.learning_roadmap_nodes
for each row execute function private.set_updated_at();

alter table public.learning_roadmaps enable row level security;
alter table public.learning_roadmap_nodes enable row level security;

create policy "learning_roadmaps_read_manager" on public.learning_roadmaps
for select to authenticated using ((select private.has_permission('learning_paths.read')));
create policy "learning_roadmap_nodes_read_manager" on public.learning_roadmap_nodes
for select to authenticated using (
  (select private.has_permission('learning_paths.read'))
  and exists (select 1 from public.learning_roadmaps r where r.id = learning_roadmap_nodes.roadmap_id)
);

revoke all on public.learning_roadmaps, public.learning_roadmap_nodes from anon, authenticated;
grant select on public.learning_roadmaps, public.learning_roadmap_nodes to authenticated;

create or replace function public.save_learning_roadmap(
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
  v_id uuid;
  v_item jsonb;
  v_node_id uuid;
  v_parent_id uuid;
  v_type text;
  v_position integer := 0;
  v_count integer;
  v_course_count integer;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_roadmap_id is null and not private.has_permission('learning_paths.create') then
    raise exception 'not_authorized';
  elsif p_roadmap_id is not null and not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120
     or char_length(coalesce(p_description, '')) > 1500
     or jsonb_typeof(p_nodes) <> 'array' then
    raise exception 'invalid_learning_roadmap';
  end if;
  v_count := jsonb_array_length(p_nodes);
  if v_count < 2 or v_count > 2000 then raise exception 'invalid_learning_roadmap_nodes'; end if;

  if p_roadmap_id is null then
    insert into public.learning_roadmaps(name, description, created_by)
    values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), (select auth.uid()))
    returning id into v_id;
  else
    update public.learning_roadmaps
      set name = btrim(p_name), description = nullif(btrim(coalesce(p_description, '')), '')
      where id = p_roadmap_id and status = 'active';
    if not found then raise exception 'learning_roadmap_not_found'; end if;
    v_id := p_roadmap_id;
    delete from public.learning_roadmap_nodes where roadmap_id = v_id;
  end if;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    v_node_id := nullif(v_item->>'id', '')::uuid;
    v_parent_id := nullif(v_item->>'parent_id', '')::uuid;
    v_type := v_item->>'node_type';
    if v_node_id is null
       or v_type is null
       or v_type not in ('course', 'chapter', 'lesson')
       or char_length(btrim(coalesce(v_item->>'title', ''))) not between 1 and 180
       or char_length(coalesce(v_item->>'description', '')) > 1500 then
      raise exception 'invalid_learning_roadmap_node';
    end if;
    if v_type = 'course' and v_parent_id is not null then
      raise exception 'invalid_learning_roadmap_hierarchy';
    elsif v_type = 'chapter' and (v_parent_id is null or not exists (
      select 1 from public.learning_roadmap_nodes n
      where n.id = v_parent_id and n.roadmap_id = v_id and n.node_type = 'course'
    )) then
      raise exception 'invalid_learning_roadmap_hierarchy';
    elsif v_type = 'lesson' and (v_parent_id is null or not exists (
      select 1 from public.learning_roadmap_nodes n
      where n.id = v_parent_id and n.roadmap_id = v_id and n.node_type = 'chapter'
    )) then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;
    insert into public.learning_roadmap_nodes(
      id, roadmap_id, parent_id, title, description, node_type, position, estimated_minutes
    ) values (
      v_node_id, v_id, v_parent_id, btrim(v_item->>'title'),
      nullif(btrim(coalesce(v_item->>'description', '')), ''),
      v_type, v_position,
      nullif(v_item->>'estimated_minutes', '')::integer
    );
    v_position := v_position + 1;
  end loop;

  select count(*) into v_course_count
  from public.learning_roadmap_nodes c
  where c.roadmap_id = v_id and c.node_type = 'course';
  if v_course_count = 0 or exists (
    select 1 from public.learning_roadmap_nodes c
    where c.roadmap_id = v_id and c.node_type = 'course'
      and not exists (select 1 from public.learning_roadmap_nodes ch
        where ch.roadmap_id = v_id and ch.parent_id = c.id and ch.node_type = 'chapter')
  ) then raise exception 'learning_roadmap_requires_course_chapter'; end if;
  return v_id;
end;
$$;

create or replace function public.archive_learning_roadmap(p_roadmap_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;
  update public.learning_roadmaps set status = 'archived'
  where id = p_roadmap_id and status = 'active';
  return found;
end;
$$;

revoke all on function public.save_learning_roadmap(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.archive_learning_roadmap(uuid) from public, anon, authenticated;
grant execute on function public.save_learning_roadmap(uuid, text, text, jsonb) to authenticated;
grant execute on function public.archive_learning_roadmap(uuid) to authenticated;

comment on table public.learning_roadmaps is 'Reusable master learning roadmaps, independent from student-specific assigned learning paths.';
comment on table public.learning_roadmap_nodes is 'Three-level reusable roadmap hierarchy: course, chapter, lesson.';
