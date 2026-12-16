
create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.has_permission(required_permission);
$$;

revoke all on function public.has_permission(text) from public, anon;
grant execute on function public.has_permission(text) to authenticated;

comment on function public.has_permission(text) is
  'Returns whether the currently authenticated user has the requested application permission. Does not expose role or user records.';
