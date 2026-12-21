-- Remove the earlier SECURITY DEFINER overload; the timezone-aware SECURITY INVOKER RPC is the only supported entry point.
drop function if exists public.set_learning_path_progress(uuid, boolean, integer, text);
