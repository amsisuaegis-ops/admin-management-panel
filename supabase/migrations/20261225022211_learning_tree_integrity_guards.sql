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
  if tg_op = 'DELETE' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(old.path_id::text, 73101)
    );
    if exists (
      select 1 from public.learning_path_progress p where p.node_id = old.id
    ) then
      raise exception 'learning_path_nodes_have_progress';
    end if;
    return old;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.path_id::text, 73101)
  );

  if tg_op = 'UPDATE' and new.path_id is distinct from old.path_id then
    raise exception 'learning_node_cannot_move_between_paths';
  end if;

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
     for share;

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
before insert or update or delete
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
  if tg_op = 'UPDATE' and new.roadmap_id is distinct from old.roadmap_id then
    raise exception 'learning_node_cannot_move_between_roadmaps';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.roadmap_id::text, 73102)
  );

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
     for share;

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
before insert or update
on public.learning_roadmap_nodes
for each row execute function private.guard_learning_roadmap_node_integrity();


create or replace function private.guard_learning_path_progress_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_node_type text;
  v_completion_mode text;
  v_target_count integer;
  v_has_children boolean;
begin
  select n.node_type, n.completion_mode, n.target_count,
         exists (
           select 1 from public.learning_path_nodes child
            where child.parent_id = n.id and child.path_id = n.path_id
         )
    into v_node_type, v_completion_mode, v_target_count, v_has_children
    from public.learning_path_nodes n
    join public.learning_paths lp on lp.id = n.path_id
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
   where n.id = new.node_id
     and n.path_id = new.path_id
     and s.id = new.student_id
     and s.status = 'active'
     and lp.status = 'published'
   for share of n, lp, s, p;

  if not found then
    raise exception 'learning_activity_not_available';
  end if;

  if v_node_type in ('section', 'chapter', 'lesson') or v_has_children then
    raise exception 'learning_group_not_completable';
  end if;

  if v_completion_mode = 'checkbox' then
    if new.completed_count not in (0, 1)
       or new.is_completed is distinct from (new.completed_count = 1) then
      raise exception 'invalid_progress_count';
    end if;
  elsif v_completion_mode = 'count' then
    if new.completed_count > coalesce(v_target_count, 0)
       or new.is_completed is distinct from (new.completed_count = v_target_count) then
      raise exception 'progress_exceeds_target';
    end if;
  else
    raise exception 'invalid_completion_mode';
  end if;

  return new;
end;
$$;

drop trigger if exists learning_path_progress_integrity_guard on public.learning_path_progress;
create trigger learning_path_progress_integrity_guard
before insert or update
on public.learning_path_progress
for each row execute function private.guard_learning_path_progress_integrity();

comment on function private.guard_learning_path_node_integrity() is
  'Enforces valid learning path parent types, acyclic hierarchy, and progress-safe node edits.';
comment on function private.guard_learning_path_progress_integrity() is
  'Validates active student, published path, leaf activity, and completion bounds; authenticated identity and student-local date window are enforced by set_learning_path_progress.';
comment on function private.guard_learning_roadmap_node_integrity() is
  'Enforces valid reusable roadmap parent types and acyclic hierarchy.';


-- Preserve the RPC's student-local date-window validation for every progress write.
-- Authenticated clients must not bypass the RPC by writing directly to the table.
alter function public.set_learning_path_progress(uuid, boolean, integer, text, text)
  security definer;

-- This RPC is intentionally callable by authenticated students; it derives the
-- student from auth.uid() and enforces ownership and the student-local date window.
-- Do not expose this SECURITY DEFINER entry point to anonymous or PUBLIC callers.
revoke execute on function public.set_learning_path_progress(uuid, boolean, integer, text, text)
  from public, anon;

revoke insert, update on table public.learning_path_progress from authenticated;

comment on function public.set_learning_path_progress(uuid, boolean, integer, text, text) is
  'learning_path_progress_write_path_hardening: validates ownership, active publication, completion bounds, and student-local path dates; authenticated progress writes must use this RPC.';

-- PostgreSQL column-level grants are independent of table-level grants.
revoke insert (
  id, path_id, node_id, student_id, is_completed, completed_count,
  student_note, completed_at, updated_at
), update (
  id, path_id, node_id, student_id, is_completed, completed_count,
  student_note, completed_at, updated_at
) on table public.learning_path_progress from authenticated;
