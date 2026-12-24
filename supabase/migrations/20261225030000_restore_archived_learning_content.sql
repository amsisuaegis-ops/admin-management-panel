-- Restore archived learning content without deleting history or exposing student paths.
-- Support the composite self-referencing FK lookup on (parent_id, roadmap_id).
create index if not exists learning_roadmap_nodes_parent_roadmap_idx
  on public.learning_roadmap_nodes(parent_id, roadmap_id);

create or replace function public.restore_learning_roadmap(p_roadmap_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;

  update public.learning_roadmaps
  set status = 'active'
  where id = p_roadmap_id and status = 'archived';

  return found;
end;
$$;

revoke all on function public.restore_learning_roadmap(uuid) from public, anon, authenticated;
grant execute on function public.restore_learning_roadmap(uuid) to authenticated;

create or replace function public.restore_learning_path(p_path_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.update') then
    raise exception 'not_authorized';
  end if;

  update public.learning_paths
  set status = 'draft'
  where id = p_path_id and status = 'archived';

  return found;
end;
$$;

revoke all on function public.restore_learning_path(uuid) from public, anon, authenticated;
grant execute on function public.restore_learning_path(uuid) to authenticated;
