-- Student records: protected by permission checks and row-level security.
insert into public.app_permissions (permission_key, module, description) values
  ('students.create', 'students', 'ایجاد پرونده هنرجو'),
  ('students.update', 'students', 'ویرایش پرونده هنرجو')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in ('students.create', 'students.update')
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text not null unique default (
    'STU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 80),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 100),
  phone text not null check (phone ~ '^[0-9+() -]{7,24}$'),
  email text check (email is null or (char_length(email) <= 254 and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$')),
  birth_date date,
  emergency_contact_name text check (emergency_contact_name is null or char_length(emergency_contact_name) <= 120),
  emergency_contact_phone text check (emergency_contact_phone is null or emergency_contact_phone ~ '^[0-9+() -]{7,24}$'),
  status text not null default 'active' check (status in ('active', 'paused', 'graduated')),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index students_name_idx on public.students (lower(last_name), lower(first_name));
create index students_phone_idx on public.students (phone);
create index students_status_idx on public.students (status);
create trigger students_set_updated_at
before update on public.students
for each row execute function private.set_updated_at();

alter table public.students enable row level security;

create policy "students_read_authorized"
on public.students for select to authenticated
using ((select private.has_permission('students.read')));

create policy "students_create_authorized"
on public.students for insert to authenticated
with check (
  (select private.has_permission('students.create'))
  and created_by = (select auth.uid())
);

create policy "students_update_authorized"
on public.students for update to authenticated
using ((select private.has_permission('students.update')))
with check ((select private.has_permission('students.update')));

revoke all on public.students from anon, authenticated;
grant select, insert, update on public.students to authenticated;

comment on table public.students is
  'Student records for sports-school operations. Access is restricted by students.* permissions and RLS.';
