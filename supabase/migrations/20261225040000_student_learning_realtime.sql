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
