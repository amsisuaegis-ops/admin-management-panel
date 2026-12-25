drop trigger if exists on_auth_user_created_assign_initial_super_admin on auth.users;

create or replace function private.assign_initial_super_admin_from_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'amsisu.aegis@gmail.com' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('nova-initial-super-admin-bootstrap'));

    if not exists (
      select 1
      from public.app_user_roles ur
      join public.app_roles r on r.id = ur.role_id
      where r.code = 'super_admin'
    ) then
      insert into public.app_user_roles (user_id, role_id)
      select new.id, r.id
      from public.app_roles r
      where r.code = 'super_admin'
      on conflict (user_id, role_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.assign_initial_super_admin_from_profile() from public, anon, authenticated;

drop trigger if exists on_profile_created_assign_initial_super_admin on public.profiles;
create trigger on_profile_created_assign_initial_super_admin
after insert on public.profiles
for each row
execute function private.assign_initial_super_admin_from_profile();
