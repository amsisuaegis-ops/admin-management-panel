-- Operational term management with soft archival; physical deletion is intentionally unavailable.
insert into public.app_permissions (permission_key, module, description) values
  ('terms.create', 'terms', 'ایجاد ترم'),
  ('terms.update', 'terms', 'ویرایش و بایگانی ترم')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in ('terms.create', 'terms.update')
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text check (description is null or char_length(description) <= 1000),
  start_date date not null,
  end_date date not null,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'completed', 'archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint terms_date_range_check check (end_date >= start_date)
);

create index terms_status_idx on public.terms (status);
create index terms_date_range_idx on public.terms (start_date, end_date);
create trigger terms_set_updated_at
before update on public.terms
for each row execute function private.set_updated_at();

alter table public.terms enable row level security;

create policy "terms_read_authorized"
on public.terms for select to authenticated
using ((select private.has_permission('terms.read')));

create policy "terms_create_authorized"
on public.terms for insert to authenticated
with check (
  (select private.has_permission('terms.create'))
  and created_by = (select auth.uid())
);

create policy "terms_update_authorized"
on public.terms for update to authenticated
using ((select private.has_permission('terms.update')))
with check ((select private.has_permission('terms.update')));

revoke all on public.terms from anon, authenticated;
grant select, insert, update on public.terms to authenticated;

comment on table public.terms is
  'Teaching terms. Records are archived instead of physically deleted to preserve operational history.';
