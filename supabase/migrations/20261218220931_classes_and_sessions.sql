-- Operational classes and scheduled sessions.
insert into public.app_permissions (permission_key, module, description) values
  ('classes.read', 'classes', 'مشاهده کلاس‌ها'),
  ('classes.create', 'classes', 'ایجاد کلاس'),
  ('classes.update', 'classes', 'ویرایش و بایگانی کلاس'),
  ('class_sessions.create', 'classes', 'زمان‌بندی جلسه کلاس'),
  ('class_sessions.update', 'classes', 'تغییر وضعیت جلسه')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in
  ('classes.read', 'classes.create', 'classes.update', 'class_sessions.create', 'class_sessions.update')
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key = 'classes.read'
where r.code in ('support', 'analyst', 'viewer')
on conflict do nothing;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  style_id uuid references public.sports_styles(id) on delete restrict,
  term_id uuid references public.terms(id) on delete restrict,
  coach_name text check (coach_name is null or char_length(btrim(coach_name)) <= 120),
  location text check (location is null or char_length(btrim(location)) <= 160),
  capacity integer not null default 20 check (capacity between 1 and 500),
  description text check (description is null or char_length(description) <= 1500),
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'completed', 'archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index classes_status_idx on public.classes(status);
create index classes_style_id_idx on public.classes(style_id);
create index classes_term_id_idx on public.classes(term_id);
create trigger classes_set_updated_at before update on public.classes
for each row execute function private.set_updated_at();

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete restrict,
  title text not null default 'جلسه آموزشی' check (char_length(btrim(title)) between 2 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_sessions_time_check check (ends_at > starts_at),
  constraint class_sessions_unique_start unique (class_id, starts_at)
);

create index class_sessions_class_start_idx on public.class_sessions(class_id, starts_at);
create index class_sessions_start_idx on public.class_sessions(starts_at);
create trigger class_sessions_set_updated_at before update on public.class_sessions
for each row execute function private.set_updated_at();

create table public.class_students (
  class_id uuid not null references public.classes(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  joined_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id) on delete restrict,
  primary key (class_id, student_id)
);

create index class_students_student_id_idx on public.class_students(student_id);

alter table public.classes enable row level security;
alter table public.class_sessions enable row level security;
alter table public.class_students enable row level security;

create policy "classes_read_authorized" on public.classes for select to authenticated
using ((select private.has_permission('classes.read')));
create policy "classes_create_authorized" on public.classes for insert to authenticated
with check ((select private.has_permission('classes.create')) and created_by = (select auth.uid()));
create policy "classes_update_authorized" on public.classes for update to authenticated
using ((select private.has_permission('classes.update')))
with check ((select private.has_permission('classes.update')));

create policy "class_sessions_read_authorized" on public.class_sessions for select to authenticated
using ((select private.has_permission('classes.read')));
create policy "class_sessions_create_authorized" on public.class_sessions for insert to authenticated
with check ((select private.has_permission('class_sessions.create')) and created_by = (select auth.uid()));
create policy "class_sessions_update_authorized" on public.class_sessions for update to authenticated
using ((select private.has_permission('class_sessions.update')))
with check ((select private.has_permission('class_sessions.update')));

create policy "class_students_read_authorized" on public.class_students for select to authenticated
using ((select private.has_permission('classes.read')));
create policy "class_students_create_authorized" on public.class_students for insert to authenticated
with check ((select private.has_permission('classes.update')) and created_by = (select auth.uid()));
create policy "class_students_update_authorized" on public.class_students for update to authenticated
using ((select private.has_permission('classes.update')))
with check ((select private.has_permission('classes.update')));

revoke all on public.classes, public.class_sessions, public.class_students from anon, authenticated;
grant select, insert, update on public.classes, public.class_sessions, public.class_students to authenticated;

comment on table public.classes is 'Operational class groups; archive instead of physical deletion.';
comment on table public.class_sessions is 'Scheduled sessions belonging to a class.';
comment on table public.class_students is 'Student enrollment records in classes.';