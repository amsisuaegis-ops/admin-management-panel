create index if not exists app_role_permissions_permission_id_idx
  on public.app_role_permissions (permission_id);

create index if not exists app_user_roles_granted_by_idx
  on public.app_user_roles (granted_by);
