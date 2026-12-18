-- Operational announcements with draft, published and archived states.
insert into public.app_permissions (permission_key, module, description) values
  ('announcements.read', 'announcements', 'مشاهده اعلان‌ها'),
  ('announcements.create', 'announcements', 'ایجاد اعلان'),
  ('announcements.update', 'announcements', 'ویرایش و انتشار اعلان')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'announcements.read', 'announcements.create', 'announcements.update'
)
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  body text not null check (char_length(btrim(body)) between 2 and 5000),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_published_at_check check (status <> 'published' or published_at is not null)
);

create index announcements_status_created_idx
  on public.announcements (status, created_at desc);

create trigger announcements_set_updated_at
before update on public.announcements
for each row execute function private.set_updated_at();

alter table public.announcements enable row level security;

create policy "announcements_read_authorized"
on public.announcements for select to authenticated
using ((select private.has_permission('announcements.read')));

create policy "announcements_create_authorized"
on public.announcements for insert to authenticated
with check (
  (select private.has_permission('announcements.create'))
  and created_by = (select auth.uid())
);

create policy "announcements_update_authorized"
on public.announcements for update to authenticated
using ((select private.has_permission('announcements.update')))
with check ((select private.has_permission('announcements.update')));

revoke all on public.announcements from anon, authenticated;
grant select, insert, update on public.announcements to authenticated;

comment on table public.announcements is
  'Internal admin announcements. Records are archived instead of physically deleted.';
