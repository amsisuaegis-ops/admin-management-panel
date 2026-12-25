-- Enforce learning tree shape and progress invariants for every write path,
-- including authenticated direct table mutations that bypass the application RPCs.

create or replace function private.guard_learning_path_node_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_type text;
  v_has_progress boolean := false;
  v_max_completed integer := 0;
  v_has_cycle boolean := false;
  v_has_invalid_child boolean := false;
begin
  if new.parent_id is null then
    if new.node_type <> 'section' then
      raise exception 'invalid_learning_node_parent';
    end if;
  else
    select n.node_type
      into v_parent_type
      from public.learning_path_nodes n
     where n.id = new.parent_id
       and n.path_id = new.path_id
     for key share;

    if not found then
      raise exception 'invalid_learning_node_parent';
    end if;

    if (new.node_type = 'chapter' and v_parent_type <> 'section')
       or (new.node_type = 'lesson' and v_parent_type <> 'chapter')
       or (new.node_type = 'section')
       or (new.node_type not in ('section', 'chapter', 'lesson')
           and v_parent_type not in ('chapter', 'lesson')) then
      raise exception 'invalid_learning_node_parent';
    end if;

    with recursive descendants(id) as (
      select child.id
        from public.learning_path_nodes child
       where child.parent_id = new.id
         and child.path_id = new.path_id
      union
      select child.id
        from public.learning_path_nodes child
        join descendants parent on child.parent_id = parent.id
       where child.path_id = new.path_id
    )
    select exists (
      select 1 from descendants where id = new.parent_id
    ) into v_has_cycle;

    if v_has_cycle or new.parent_id = new.id then
      raise exception 'learning_tree_cycle';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    select exists (
      select 1 from public.learning_path_progress p where p.node_id = old.id
    ), coalesce((
      select max(p.completed_count)
        from public.learning_path_progress p
       where p.node_id = old.id
    ), 0)
    into v_has_progress, v_max_completed;

    if v_has_progress and (
      new.node_type in ('section', 'chapter', 'lesson')
      or new.completion_mode is distinct from old.completion_mode
      or (new.completion_mode = 'count' and v_max_completed > coalesce(new.target_count, 0))
    ) then
      raise exception 'learning_node_progress_conflict';
    end if;

    if new.node_type = 'section' then
      select exists (
        select 1 from public.learning_path_nodes child
         where child.parent_id = old.id and child.path_id = old.path_id
           and child.node_type <> 'chapter'
      ) into v_has_invalid_child;
    elsif new.node_type = 'chapter' then
      select exists (
        select 1 from public.learning_path_nodes child
         where child.parent_id = old.id and child.path_id = old.path_id
           and child.node_type in ('section', 'chapter')
      ) into v_has_invalid_child;
    elsif new.node_type = 'lesson' then
      select exists (
        select 1 from public.learning_path_nodes child
         where child.parent_id = old.id and child.path_id = old.path_id
           and child.node_type in ('section', 'chapter', 'lesson')
      ) into v_has_invalid_child;
    else
      select exists (
        select 1 from public.learning_path_nodes child
         where child.parent_id = old.id and child.path_id = old.path_id
      ) into v_has_invalid_child;
    end if;

    if v_has_invalid_child then
      raise exception 'invalid_learning_node_parent';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists learning_path_nodes_integrity_guard on public.learning_path_nodes;
create trigger learning_path_nodes_integrity_guard
before insert or update of path_id, parent_id, node_type, completion_mode, target_count
on public.learning_path_nodes
for each row execute function private.guard_learning_path_node_integrity();

create or replace function private.guard_learning_roadmap_node_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_type text;
  v_has_cycle boolean := false;
  v_has_invalid_child boolean := false;
begin
  if new.node_type = 'course' then
    if new.parent_id is not null then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;
  else
    if new.parent_id is null then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;

    select n.node_type
      into v_parent_type
      from public.learning_roadmap_nodes n
     where n.id = new.parent_id
       and n.roadmap_id = new.roadmap_id
     for key share;

    if not found
       or (new.node_type = 'chapter' and v_parent_type <> 'course')
       or (new.node_type = 'lesson' and v_parent_type <> 'chapter') then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;

    with recursive descendants(id) as (
      select child.id
        from public.learning_roadmap_nodes child
       where child.parent_id = new.id
         and child.roadmap_id = new.roadmap_id
      union
      select child.id
        from public.learning_roadmap_nodes child
        join descendants parent on child.parent_id = parent.id
       where child.roadmap_id = new.roadmap_id
    )
    select exists (
      select 1 from descendants where id = new.parent_id
    ) into v_has_cycle;

    if v_has_cycle or new.parent_id = new.id then
      raise exception 'learning_tree_cycle';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.node_type = 'course' then
      select exists (
        select 1 from public.learning_roadmap_nodes child
         where child.parent_id = old.id and child.roadmap_id = old.roadmap_id
           and child.node_type <> 'chapter'
      ) into v_has_invalid_child;
    elsif new.node_type = 'chapter' then
      select exists (
        select 1 from public.learning_roadmap_nodes child
         where child.parent_id = old.id and child.roadmap_id = old.roadmap_id
           and child.node_type <> 'lesson'
      ) into v_has_invalid_child;
    else
      select exists (
        select 1 from public.learning_roadmap_nodes child
         where child.parent_id = old.id and child.roadmap_id = old.roadmap_id
      ) into v_has_invalid_child;
    end if;

    if v_has_invalid_child then
      raise exception 'invalid_learning_roadmap_hierarchy';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists learning_roadmap_nodes_integrity_guard on public.learning_roadmap_nodes;
create trigger learning_roadmap_nodes_integrity_guard
before insert or update of roadmap_id, parent_id, node_type
on public.learning_roadmap_nodes
for each row execute function private.guard_learning_roadmap_node_integrity();

comment on function private.guard_learning_path_node_integrity() is
  'Enforces valid learning path parent types, acyclic hierarchy, and progress-safe node edits.';
comment on function private.guard_learning_roadmap_node_integrity() is
  'Enforces valid reusable roadmap parent types and acyclic hierarchy.';
