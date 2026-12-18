-- Remove the non-unique duplicate of the existing unique (class_id, starts_at) index.
-- The unique index already supports lookups by class_id and starts_at while
-- also enforcing the one-session-per-class/start-time constraint.
drop index if exists public.class_sessions_class_start_idx;
