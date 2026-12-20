-- Per-exercise schedule length, independent of the overall program window.
-- Existing exercises remain NULL so this additive migration does not retroactively
-- shorten any already-published training plan.
alter table public.training_exercises
  add column if not exists active_days integer
  check (active_days is null or active_days between 1 and 365);

comment on column public.training_exercises.active_days is
  'Number of calendar days this exercise is available from its parent program start date; NULL preserves legacy program-wide scheduling.';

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
  exercise_active_days integer;
begin
  if auth.uid() is null or not private.has_permission('exercises.create') then
    raise exception 'not_authorized';
  end if;
  if p_exercises is null or jsonb_typeof(p_exercises) is distinct from 'array' then
    raise exception 'invalid_exercises';
  end if;
  if jsonb_array_length(p_exercises) < 1 or jsonb_array_length(p_exercises) > 40 then
    raise exception 'invalid_exercises';
  end if;
  if p_status is null or p_status not in ('draft', 'published') then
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
    exercise_active_days := coalesce(nullif(exercise_item->>'active_days', '')::integer, 30);
    if exercise_active_days < 1 or exercise_active_days > 365 then
      raise exception 'invalid_exercise_active_days';
    end if;

    insert into public.training_exercises (
      program_id, name, instructions, position, sets_count, reps_count,
      duration_seconds, rest_seconds, active_days
    ) values (
      new_program_id,
      btrim(exercise_item->>'name'),
      nullif(btrim(coalesce(exercise_item->>'instructions', '')), ''),
      exercise_position,
      (exercise_item->>'sets_count')::integer,
      nullif(exercise_item->>'reps_count', '')::integer,
      nullif(exercise_item->>'duration_seconds', '')::integer,
      coalesce(nullif(exercise_item->>'rest_seconds', '')::integer, 0),
      exercise_active_days
    );
    exercise_position := exercise_position + 1;
  end loop;

  return new_program_id;
end;
$$;

revoke all on function public.create_training_program(uuid, uuid, text, text, text, date, date, jsonb) from public, anon;
grant execute on function public.create_training_program(uuid, uuid, text, text, text, date, date, jsonb) to authenticated;

create or replace function public.set_training_exercise_completion(
  p_exercise_id uuid,
  p_completed_on date,
  p_completed boolean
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
  v_active_days integer;
  v_exercise_ends_on date;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if p_completed is null then
    raise exception 'invalid_completion_state';
  end if;

  -- Completion days use one server-authoritative calendar: UTC.
  -- The client cannot shift the accepted date by supplying a different timezone.
  if p_completed_on is null
     or p_completed_on <> (pg_catalog.now() at time zone 'UTC')::date then
    raise exception 'completion_must_be_today';
  end if;

  select s.id, tp.id, coalesce(tp.starts_on, (tp.created_at at time zone 'UTC')::date),
         tp.ends_on, e.active_days
    into v_student_id, v_program_id, v_starts_on, v_ends_on, v_active_days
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

  v_exercise_ends_on := v_ends_on;
  if v_active_days is not null then
    v_exercise_ends_on := v_starts_on + v_active_days - 1;
    if v_ends_on is not null then
      v_exercise_ends_on := least(v_exercise_ends_on, v_ends_on);
    end if;
  end if;

  if p_completed_on < v_starts_on
     or (v_exercise_ends_on is not null and p_completed_on > v_exercise_ends_on) then
    raise exception 'exercise_schedule_inactive_today';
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

-- Remove the legacy client-timezone overload so callers cannot keep using it.
drop function if exists public.set_training_exercise_completion(uuid, date, boolean, text);

revoke all on function public.set_training_exercise_completion(uuid, date, boolean)
  from public, anon, authenticated;
grant execute on function public.set_training_exercise_completion(uuid, date, boolean)
  to authenticated;
