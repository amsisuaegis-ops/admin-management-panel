-- Supabase Realtime cannot apply Postgres Changes filters to DELETE events.
-- FULL identity exposes the old scope columns so clients can safely ignore unrelated deletes.
-- This changes replication metadata only; it does not modify student data or progress.
alter table public.learning_paths replica identity full;
alter table public.learning_path_nodes replica identity full;
alter table public.learning_path_progress replica identity full;
