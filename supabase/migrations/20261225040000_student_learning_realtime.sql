-- Deliver published learning-path changes to an already-open student portal.
-- The client listens only to its own student_id and then re-reads data through RLS.
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
      from pg_catalog.pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'learning_paths'
  ) then
    execute 'alter publication supabase_realtime add table public.learning_paths';
  end if;
end;
$$;

comment on table public.learning_paths is
  'Student learning paths. Updates are published through Supabase Realtime so open student portals can refresh without manual reload.';

-- Node rows are the actual editable curriculum content. Touching a node must
-- update its parent path so the student-scoped Realtime subscription receives
-- a safe invalidation event even when the path's own columns did not change.
create or replace function private.publish_learning_path_node_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path_id uuid;
begin
  v_path_id := case when tg_op = 'DELETE' then old.path_id else new.path_id end;

  update public.learning_paths
     set updated_at = pg_catalog.clock_timestamp()
   where id = v_path_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists learning_path_nodes_realtime_invalidation
  on public.learning_path_nodes;
create trigger learning_path_nodes_realtime_invalidation
after insert or update or delete on public.learning_path_nodes
for each row execute function private.publish_learning_path_node_change();

revoke all on function private.publish_learning_path_node_change() from public, anon, authenticated;

comment on function private.publish_learning_path_node_change() is
  'Emits a student-scoped Realtime invalidation by touching the parent learning path after curriculum node mutations; student clients re-read through RLS.';
