-- Record successful mutations for the core operational modules.
-- Only changed field names are stored; personal values and free-form notes are excluded.
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new jsonb;
  v_old jsonb;
  v_resource_id text;
  v_changed_fields jsonb;
begin
  if tg_op = 'DELETE' then
    v_new := to_jsonb(old);
    v_old := '{}'::jsonb;
  elsif tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_old := '{}'::jsonb;
  else
    v_new := to_jsonb(new);
    v_old := to_jsonb(old);
  end if;

  v_resource_id := coalesce(
    v_new ->> 'id',
    v_new ->> 'student_id',
    v_new ->> 'code'
  );

  if tg_table_name = 'class_students' then
    v_resource_id := concat_ws(':', v_new ->> 'class_id', v_new ->> 'student_id');
  end if;

  select coalesce(jsonb_agg(fields.key order by fields.key), '[]'::jsonb)
    into v_changed_fields
  from jsonb_object_keys(v_new) as fields(key)
  where fields.key not in (
    'email',
    'phone',
    'first_name',
    'last_name',
    'coach_name',
    'created_by',
    'birth_date',
    'display_name',
    'avatar_url',
    'notes',
    'instructions',
    'emergency_contact_name',
    'emergency_contact_phone',
    'token',
    'token_hash',
    'password',
    'password_hash'
  )
  and (
    tg_op <> 'UPDATE'
    or (v_new -> fields.key) is distinct from (v_old -> fields.key)
  );

  insert into public.audit_logs (
    actor_user_id,
    action,
    resource_type,
    resource_id,
    metadata
  )
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_resource_id,
    jsonb_build_object('changed_fields', v_changed_fields)
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

revoke all on function private.audit_row_change() from public, anon, authenticated;

create trigger audit_students_changes
after insert or update or delete on public.students
for each row execute function private.audit_row_change();

create trigger audit_terms_changes
after insert or update or delete on public.terms
for each row execute function private.audit_row_change();

create trigger audit_sports_styles_changes
after insert or update or delete on public.sports_styles
for each row execute function private.audit_row_change();

create trigger audit_training_programs_changes
after insert or update or delete on public.training_programs
for each row execute function private.audit_row_change();

create trigger audit_training_exercises_changes
after insert or update or delete on public.training_exercises
for each row execute function private.audit_row_change();

create trigger audit_training_exercise_completions_changes
after insert or update or delete on public.training_exercise_completions
for each row execute function private.audit_row_change();

create trigger audit_classes_changes
after insert or update or delete on public.classes
for each row execute function private.audit_row_change();

create trigger audit_class_sessions_changes
after insert or update or delete on public.class_sessions
for each row execute function private.audit_row_change();

create trigger audit_class_students_changes
after insert or update or delete on public.class_students
for each row execute function private.audit_row_change();

create trigger audit_announcements_changes
after insert or update or delete on public.announcements
for each row execute function private.audit_row_change();

comment on function private.audit_row_change() is
  'Writes append-only audit metadata for successful core-module row mutations. Stores changed field names only, never personal values.';
