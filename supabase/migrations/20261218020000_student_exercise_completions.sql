-- Persist student check-ins for each assigned exercise and local calendar day.
create table if not exists public.training_exercise_completions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  program_id uuid not null references public.training_programs(id) on delete cascade,
  exercise_id uuid not null references public.training_exercises(id) on delete cascade,
  completed_on date not null,
  created_at timestamptz not null default now(),
  constraint training_exercise_completions_once_per_day
    unique (exercise_id, completed_on)
);

create index if not exists training_exercise_completions_student_day_idx
  on public.training_exercise_completions(student_id, completed_on desc);
create index if not exists training_exercise_completions_program_day_idx
  on public.training_exercise_completions(program_id, completed_on desc);

alter table public.training_exercise_completions enable row level security;

revoke all on public.training_exercise_completions from anon, authenticated;
grant select on public.training_exercise_completions to authenticated;

drop policy if exists "training_exercise_completions_read_owner_or_manager"
  on public.training_exercise_completions;
create policy "training_exercise_completions_read_owner_or_manager"
on public.training_exercise_completions for select to authenticated
using (
  (select private.has_permission('exercises.read'))
  or exists (
    select 1
    from public.training_programs tp
    join public.students s on s.id = tp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where tp.id = training_exercise_completions.program_id
      and s.id = training_exercise_completions.student_id
      and tp.status = 'published'
      and s.status = 'active'
      and s.auth_user_id = (select auth.uid())
  )
);

-- A student can only toggle an exercise belonging to their own active, published program.
-- The client supplies its IANA timezone so the server validates the current local day.
create or replace function public.set_training_exercise_completion(
  p_exercise_id uuid,
  p_completed_on date,
  p_completed boolean,
  p_timezone text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_program_id uuid;
  v_starts_on date;
  v_ends_on date;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if p_completed is null then
    raise exception 'invalid_completion_state';
  end if;

  if p_timezone is null or char_length(p_timezone) > 100
     or not exists (
       select 1 from pg_catalog.pg_timezone_names
       where name = p_timezone
     ) then
    raise exception 'invalid_timezone';
  end if;

  if p_completed_on is null
     or p_completed_on <> (pg_catalog.now() at time zone p_timezone)::date then
    raise exception 'completion_must_be_today';
  end if;

  select s.id, tp.id, tp.starts_on, tp.ends_on
    into v_student_id, v_program_id, v_starts_on, v_ends_on
  from public.training_exercises e
  join public.training_programs tp on tp.id = e.program_id
  join public.students s on s.id = tp.student_id
  join public.profiles profile on profile.id = s.auth_user_id and profile.is_active = true
  where e.id = p_exercise_id
    and s.auth_user_id = auth.uid()
    and s.status = 'active'
    and tp.status = 'published'
  limit 1;

  if not found then
    raise exception 'exercise_not_available';
  end if;

  if (v_starts_on is not null and p_completed_on < v_starts_on)
     or (v_ends_on is not null and p_completed_on > v_ends_on) then
    raise exception 'program_not_active_today';
  end if;

  if p_completed then
    insert into public.training_exercise_completions (
      student_id, program_id, exercise_id, completed_on
    ) values (
      v_student_id, v_program_id, p_exercise_id, p_completed_on
    )
    on conflict (exercise_id, completed_on) do nothing;
  else
    delete from public.training_exercise_completions
    where student_id = v_student_id
      and program_id = v_program_id
      and exercise_id = p_exercise_id
      and completed_on = p_completed_on;
  end if;

  return p_completed;
end;
$$;

revoke all on function public.set_training_exercise_completion(uuid, date, boolean, text)
  from public, anon, authenticated;
grant execute on function public.set_training_exercise_completion(uuid, date, boolean, text)
  to authenticated;

comment on table public.training_exercise_completions is
  'One idempotent completion record per assigned exercise and local calendar day.';
