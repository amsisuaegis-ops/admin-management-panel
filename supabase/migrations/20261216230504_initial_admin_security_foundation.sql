
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text check (display_name is null or char_length(display_name) <= 120),
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.app_roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,63}$'),
  name text not null,
  description text,
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.app_permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique check (permission_key ~ '^[a-z][a-z0-9_.-]{1,95}$'),
  module text not null,
  description text not null,
  created_at timestamptz not null default now()
);

create table public.app_role_permissions (
  role_id uuid not null references public.app_roles(id) on delete cascade,
  permission_id uuid not null references public.app_permissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

create table public.app_user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.app_roles(id) on delete restrict,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  resource_type text not null check (char_length(resource_type) between 1 and 120),
  resource_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));
create index app_user_roles_role_id_idx on public.app_user_roles (role_id);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_user_id_idx on public.audit_logs (actor_user_id);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create or replace function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    nullif(
      left(
        btrim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', '')),
        120
      ),
      ''
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

revoke all on function private.handle_auth_user_change() from public, anon, authenticated;
create trigger on_auth_user_created_or_email_updated
after insert or update of email on auth.users
for each row execute function private.handle_auth_user_change();

create or replace function private.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.app_user_roles ur on ur.user_id = p.id
    join public.app_roles r on r.id = ur.role_id
    left join public.app_role_permissions rp on rp.role_id = r.id
    left join public.app_permissions ap on ap.id = rp.permission_id
    where p.id = (select auth.uid())
      and p.is_active = true
      and (r.code = 'super_admin' or ap.permission_key = required_permission)
  );
$$;

revoke all on function private.has_permission(text) from public, anon;
grant execute on function private.has_permission(text) to authenticated;

insert into public.app_roles (code, name, description) values
  ('super_admin', 'مدیر کل', 'دسترسی کامل و راهبری سامانه'),
  ('admin', 'مدیر سامانه', 'مدیریت روزمره سامانه با محدودیت عملیات بسیار حساس'),
  ('manager', 'مدیر واحد', 'مدیریت عملیات و منابع واحد'),
  ('support', 'پشتیبانی', 'دسترسی محدود برای پشتیبانی کاربران و سفارش‌ها'),
  ('analyst', 'تحلیل‌گر', 'دسترسی تحلیلی و گزارش‌گیری'),
  ('viewer', 'مشاهده‌گر', 'دسترسی فقط‌خواندنی')
on conflict (code) do nothing;

insert into public.app_permissions (permission_key, module, description) values
  ('dashboard.read', 'dashboard', 'مشاهده داشبورد'),
  ('users.read', 'users', 'مشاهده کاربران'),
  ('users.create', 'users', 'ایجاد کاربران'),
  ('users.update', 'users', 'ویرایش اطلاعات کاربران'),
  ('users.disable', 'users', 'فعال یا غیرفعال‌سازی کاربران'),
  ('users.delete', 'users', 'حذف کاربران'),
  ('users.roles.read', 'users', 'مشاهده نقش‌های کاربران'),
  ('users.roles.assign', 'users', 'تخصیص نقش به کاربران'),
  ('roles.read', 'roles', 'مشاهده نقش‌ها'),
  ('roles.create', 'roles', 'ایجاد نقش'),
  ('roles.update', 'roles', 'ویرایش نقش'),
  ('roles.delete', 'roles', 'حذف نقش'),
  ('projects.read', 'projects', 'مشاهده پروژه‌ها'),
  ('projects.create', 'projects', 'ایجاد پروژه'),
  ('projects.update', 'projects', 'ویرایش پروژه'),
  ('projects.delete', 'projects', 'حذف پروژه'),
  ('orders.read', 'orders', 'مشاهده سفارش‌ها'),
  ('orders.create', 'orders', 'ایجاد سفارش'),
  ('orders.update', 'orders', 'ویرایش سفارش'),
  ('orders.delete', 'orders', 'حذف سفارش'),
  ('finance.read', 'finance', 'مشاهده اطلاعات مالی'),
  ('reports.read', 'reports', 'مشاهده گزارش‌ها'),
  ('reports.export', 'reports', 'خروجی گرفتن از گزارش‌ها'),
  ('activity.read', 'activity', 'مشاهده رویدادهای فعالیت'),
  ('modules.read', 'modules', 'مشاهده ماژول‌ها'),
  ('modules.manage', 'modules', 'مدیریت ماژول‌ها'),
  ('settings.read', 'settings', 'مشاهده تنظیمات'),
  ('settings.manage', 'settings', 'مدیریت تنظیمات'),
  ('audit.read', 'audit', 'مشاهده گزارش ممیزی')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
cross join public.app_permissions p
where r.code = 'super_admin'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key not in ('users.delete', 'roles.delete', 'settings.manage')
where r.code = 'admin'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'dashboard.read', 'users.read', 'projects.read', 'projects.create',
  'projects.update', 'orders.read', 'orders.create', 'orders.update',
  'reports.read', 'activity.read'
)
where r.code = 'manager'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'dashboard.read', 'users.read', 'orders.read', 'orders.update', 'activity.read'
)
where r.code = 'support'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'dashboard.read', 'finance.read', 'reports.read', 'reports.export', 'activity.read'
)
where r.code = 'analyst'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in ('dashboard.read', 'reports.read')
where r.code = 'viewer'
on conflict do nothing;

alter table public.profiles enable row level security;
alter table public.app_roles enable row level security;
alter table public.app_permissions enable row level security;
alter table public.app_role_permissions enable row level security;
alter table public.app_user_roles enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_self_or_user_admin"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select private.has_permission('users.read')));

create policy "profiles_update_self_or_user_admin"
on public.profiles for update to authenticated
using (id = (select auth.uid()) or (select private.has_permission('users.update')))
with check (id = (select auth.uid()) or (select private.has_permission('users.update')));

create policy "authenticated_read_roles"
on public.app_roles for select to authenticated using (true);

create policy "authenticated_read_permissions"
on public.app_permissions for select to authenticated using (true);

create policy "authenticated_read_role_permissions"
on public.app_role_permissions for select to authenticated using (true);

create policy "user_roles_select_self_or_authorized"
on public.app_user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select private.has_permission('users.roles.read')));

create policy "audit_logs_read_authorized"
on public.audit_logs for select to authenticated
using ((select private.has_permission('audit.read')));

revoke all on public.profiles, public.app_roles, public.app_permissions,
  public.app_role_permissions, public.app_user_roles, public.audit_logs
from anon, authenticated;

grant usage on schema public to authenticated;
grant select on public.profiles, public.app_roles, public.app_permissions,
  public.app_role_permissions, public.app_user_roles, public.audit_logs
to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

comment on table public.profiles is 'Application profile tied one-to-one to auth.users. Authorization state is not stored in user-editable metadata.';
comment on table public.app_roles is 'System and application roles used by server-side RBAC.';
comment on table public.app_permissions is 'Permission catalog for application modules and actions.';
comment on table public.app_role_permissions is 'Permission assignments attached to roles.';
comment on table public.app_user_roles is 'Role assignments. Clients can read authorized records but cannot write assignments directly.';
comment on table public.audit_logs is 'Append-only audit records written by trusted server-side operations.';
