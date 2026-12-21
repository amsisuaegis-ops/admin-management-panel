-- Allow students to update only their own published-path progress under RLS.
drop policy if exists "learning_path_progress_create_owner" on public.learning_path_progress;
create policy "learning_path_progress_create_owner" on public.learning_path_progress for insert to authenticated
with check (
  exists (
    select 1 from public.learning_paths lp
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where lp.id = learning_path_progress.path_id and s.id = learning_path_progress.student_id
      and s.auth_user_id = (select auth.uid()) and s.status = 'active' and lp.status = 'published'
  )
);

drop policy if exists "learning_path_progress_update_owner" on public.learning_path_progress;
create policy "learning_path_progress_update_owner" on public.learning_path_progress for update to authenticated
using (
  exists (
    select 1 from public.learning_paths lp
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where lp.id = learning_path_progress.path_id and s.id = learning_path_progress.student_id
      and s.auth_user_id = (select auth.uid()) and s.status = 'active' and lp.status = 'published'
  )
)
with check (
  exists (
    select 1 from public.learning_paths lp
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where lp.id = learning_path_progress.path_id and s.id = learning_path_progress.student_id
      and s.auth_user_id = (select auth.uid()) and s.status = 'active' and lp.status = 'published'
  )
);

grant insert, update on public.learning_path_progress to authenticated;
create index if not exists learning_path_nodes_parent_path_idx on public.learning_path_nodes(parent_id, path_id);
create index if not exists learning_path_progress_node_path_idx on public.learning_path_progress(node_id, path_id);
create index if not exists learning_path_progress_path_idx on public.learning_path_progress(path_id);
create index if not exists learning_paths_created_by_idx on public.learning_paths(created_by);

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
  if v_node_type in ('chapter', 'section') or exists (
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
