-- Keep assigned learning trees and student progress synchronized without manual refresh.
-- Row-level security policies already scope SELECT visibility to the assigned student
-- and authorized managers; this only enables change delivery for those existing rules.
alter publication supabase_realtime add table public.learning_path_nodes;
alter publication supabase_realtime add table public.learning_path_progress;
