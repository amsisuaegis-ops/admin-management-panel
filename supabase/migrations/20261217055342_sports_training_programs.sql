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

drop policy if exists "students_read_authorized" on public.students;
create policy "students_read_authorized"
on public.students for select to authenticated
using (
  (select private.has_permission('students.read'))
  or auth_user_id = (select auth.uid())
);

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

-- Allow an authorized manager to grant only the dedicated student role.
create policy "student_role_assignment_authorized"
on public.app_user_roles for insert to authenticated
with check (
  (select private.has_permission('students.update'))
  and exists (
    select 1 from public.app_roles r
    where r.id = app_user_roles.role_id and r.code = 'student'
  )
);

grant insert on public.app_user_roles to authenticated;

-- An administrator links an existing login by exact email; the linked account receives
-- only the student-portal role in addition to any roles it already has.
create or replace function public.link_student_account(p_student_id uuid, p_email text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if auth.uid() is null or not private.has_permission('students.update') then
    raise exception 'not_authorized';
  end if;

  if (
    select count(*) from public.profiles p
    where lower(p.email) = lower(btrim(p_email))
      and p.is_active = true
  ) <> 1 then
    raise exception 'account_not_found_or_ambiguous';
  end if;

  select p.id into target_user_id
  from public.profiles p
  where lower(p.email) = lower(btrim(p_email))
    and p.is_active = true;

  if exists (
    select 1
    from public.app_user_roles ur
    join public.app_roles r on r.id = ur.role_id
    where ur.user_id = target_user_id and r.code <> 'student'
  ) then
    raise exception 'account_has_other_role';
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


create or replace function public.create_training_program(
  p_student_id uuid,
  p_style_id uuid,
  p_title text,
  p_description text,
  p_status text,
  p_starts_on date,
  p_ends_on date,
  p_exercises jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_program_id uuid;
  exercise_item jsonb;
  exercise_position integer := 0;
begin
  if auth.uid() is null or not private.has_permission('exercises.create') then
    raise exception 'not_authorized';
  end if;
  if jsonb_typeof(p_exercises) <> 'array' or jsonb_array_length(p_exercises) < 1 or jsonb_array_length(p_exercises) > 40 then
    raise exception 'invalid_exercises';
  end if;
  if p_status not in ('draft', 'published') then
    raise exception 'invalid_status';
  end if;

  if not exists (
    select 1 from public.students s
    where s.id = p_student_id and s.status = 'active'
      and (p_status <> 'published' or s.auth_user_id is not null)
  ) then
    raise exception 'student_not_ready';
  end if;
  if not exists (
    select 1 from public.sports_styles st
    where st.id = p_style_id and st.is_active = true
  ) then
    raise exception 'style_not_active';
  end if;

  insert into public.training_programs (
    student_id, style_id, title, description, status, starts_on, ends_on, created_by
  ) values (
    p_student_id, p_style_id, btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
    p_status, p_starts_on, p_ends_on, auth.uid()
  ) returning id into new_program_id;

  for exercise_item in select value from jsonb_array_elements(p_exercises)
  loop
    insert into public.training_exercises (
      program_id, name, instructions, position, sets_count, reps_count, duration_seconds, rest_seconds
    ) values (
      new_program_id,
      btrim(exercise_item->>'name'),
      nullif(btrim(coalesce(exercise_item->>'instructions', '')), ''),
      exercise_position,
      (exercise_item->>'sets_count')::integer,
      nullif(exercise_item->>'reps_count', '')::integer,
      nullif(exercise_item->>'duration_seconds', '')::integer,
      coalesce(nullif(exercise_item->>'rest_seconds', '')::integer, 0)
    );
    exercise_position := exercise_position + 1;
  end loop;

  return new_program_id;
end;
$$;

revoke all on function public.create_training_program(uuid, uuid, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.create_training_program(uuid, uuid, text, text, text, date, date, jsonb) to authenticated;
