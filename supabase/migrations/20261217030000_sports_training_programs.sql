-- Sports styles, assigned training programs, and student portal access.
insert into public.app_permissions (permission_key, module, description) values
  ('sports.create', 'sports', 'ایجاد سبک ورزشی'),
  ('sports.update', 'sports', 'ویرایش و غیرفعال‌سازی سبک ورزشی'),
  ('exercises.create', 'exercises', 'تعریف برنامه و حرکت تمرینی'),
  ('exercises.update', 'exercises', 'ویرایش برنامه و حرکت تمرینی'),
  ('student_portal.read', 'student_portal', 'مشاهده برنامه تمرینی اختصاصی هنرجو')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'sports.create', 'sports.update', 'exercises.create', 'exercises.update'
)
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

insert into public.app_roles (code, name, description)
values ('student', 'هنرجو', 'دسترسی محدود به برنامه‌های تمرینی اختصاص‌یافته')
on conflict (code) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key = 'student_portal.read'
where r.code = 'student'
on conflict do nothing;

alter table public.students
  add column auth_user_id uuid references auth.users(id) on delete set null;

create unique index students_auth_user_id_unique
  on public.students(auth_user_id)
  where auth_user_id is not null;

create table public.sports_styles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  description text check (description is null or char_length(description) <= 1000),
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name)
);

create trigger sports_styles_set_updated_at
before update on public.sports_styles
for each row execute function private.set_updated_at();

create table public.training_programs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  style_id uuid not null references public.sports_styles(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text check (description is null or char_length(description) <= 1500),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  starts_on date,
  ends_on date,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_on is null or ends_on is null or ends_on >= starts_on)
);

create index training_programs_student_idx on public.training_programs(student_id, created_at desc);
create index training_programs_status_idx on public.training_programs(status);

create trigger training_programs_set_updated_at
before update on public.training_programs
for each row execute function private.set_updated_at();

create table public.training_exercises (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.training_programs(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  instructions text check (instructions is null or char_length(instructions) <= 1500),
  position integer not null default 0 check (position >= 0),
  sets_count integer not null check (sets_count between 1 and 30),
  reps_count integer check (reps_count is null or reps_count between 1 and 500),
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 86400),
  rest_seconds integer not null default 0 check (rest_seconds between 0 and 3600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reps_count is not null or duration_seconds is not null)
);

create index training_exercises_program_position_idx on public.training_exercises(program_id, position, created_at);

create trigger training_exercises_set_updated_at
before update on public.training_exercises
for each row execute function private.set_updated_at();

alter table public.sports_styles enable row level security;
alter table public.training_programs enable row level security;
alter table public.training_exercises enable row level security;

create policy "sports_styles_read_authorized_or_assigned"
on public.sports_styles for select to authenticated
using (
  (select private.has_permission('sports.read'))
  or (
    is_active = true
    and exists (
      select 1 from public.training_programs tp
      join public.students s on s.id = tp.student_id
      where tp.style_id = sports_styles.id
        and tp.status = 'published'
        and s.auth_user_id = (select auth.uid())
    )
  )
);

create policy "sports_styles_create_authorized"
on public.sports_styles for insert to authenticated
with check (
  (select private.has_permission('sports.create'))
  and created_by = (select auth.uid())
);

create policy "sports_styles_update_authorized"
on public.sports_styles for update to authenticated
using ((select private.has_permission('sports.update')))
with check ((select private.has_permission('sports.update')));

create policy "training_programs_read_authorized_or_owner"
on public.training_programs for select to authenticated
using (
  (select private.has_permission('exercises.read'))
  or (
    status = 'published'
    and exists (
      select 1 from public.students s
      where s.id = training_programs.student_id
        and s.auth_user_id = (select auth.uid())
    )
  )
);

create policy "training_programs_create_authorized"
on public.training_programs for insert to authenticated
with check (
  (select private.has_permission('exercises.create'))
  and created_by = (select auth.uid())
);

create policy "training_programs_update_authorized"
on public.training_programs for update to authenticated
using ((select private.has_permission('exercises.update')))
with check ((select private.has_permission('exercises.update')));

create policy "training_exercises_read_authorized_or_owner"
on public.training_exercises for select to authenticated
using (
  (select private.has_permission('exercises.read'))
  or exists (
    select 1 from public.training_programs tp
    join public.students s on s.id = tp.student_id
    where tp.id = training_exercises.program_id
      and tp.status = 'published'
      and s.auth_user_id = (select auth.uid())
  )
);

create policy "training_exercises_create_authorized"
on public.training_exercises for insert to authenticated
with check (
  (select private.has_permission('exercises.create'))
  and exists (
    select 1 from public.training_programs tp
    where tp.id = training_exercises.program_id
      and tp.created_by = (select auth.uid())
  )
);

create policy "training_exercises_update_authorized"
on public.training_exercises for update to authenticated
using ((select private.has_permission('exercises.update')))
with check ((select private.has_permission('exercises.update')));

revoke all on public.sports_styles, public.training_programs, public.training_exercises from anon, authenticated;
grant select, insert, update on public.sports_styles, public.training_programs, public.training_exercises to authenticated;

-- An administrator links an existing login by exact email; the linked account receives
-- only the student-portal role in addition to any roles it already has.
create or replace function public.link_student_account(p_student_id uuid, p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if auth.uid() is null or not private.has_permission('students.update') then
    raise exception 'not_authorized';
  end if;

  select p.id into target_user_id
  from public.profiles p
  where lower(p.email) = lower(btrim(p_email))
    and p.is_active = true;

  if target_user_id is null then
    raise exception 'account_not_found';
  end if;

  update public.students
  set auth_user_id = target_user_id
  where id = p_student_id;

  if not found then
    raise exception 'student_not_found';
  end if;

  insert into public.app_user_roles (user_id, role_id, granted_by)
  select target_user_id, r.id, auth.uid()
  from public.app_roles r
  where r.code = 'student'
  on conflict (user_id, role_id) do nothing;

  return true;
end;
$$;

revoke all on function public.link_student_account(uuid, text) from public, anon;
grant execute on function public.link_student_account(uuid, text) to authenticated;

comment on table public.sports_styles is 'Sports styles managed by authorized staff.';
comment on table public.training_programs is 'Individual training plans assigned to one student; only published plans are visible in the student portal.';
comment on table public.training_exercises is 'Ordered exercise items with sets, repetitions, duration, and rest intervals.';
