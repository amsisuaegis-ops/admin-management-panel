-- Make class roster capacity enforcement unavoidable for every write path.
-- Enrollment RPCs and direct table access are serialized by locking the parent class.
create or replace function private.guard_class_student_enrollment()
returns trigger
language plpgsql
set search_path = public, private, pg_temp
as $$
declare
  v_capacity integer;
  v_class_status text;
  v_student_status text;
  v_active_count integer;
  v_needs_capacity_check boolean;
begin
  if auth.uid() is null or not private.has_permission('classes.update') then
    raise exception 'برای مدیریت عضویت کلاس مجوز کافی ندارید.';
  end if;

  if tg_op = 'UPDATE' then
    if new.class_id is distinct from old.class_id
       or new.student_id is distinct from old.student_id
 then
      raise exception 'شناسه‌ها و سوابق اصلی عضویت قابل تغییر نیستند.';
    end if;
  elsif new.status <> 'active' then
    raise exception 'عضویت جدید باید با وضعیت فعال ثبت شود.';
  end if;

  select capacity, status
    into v_capacity, v_class_status
  from public.classes
  where id = new.class_id
  for update;

  if not found then
    raise exception 'کلاس پیدا نشد.';
  end if;

  if new.status = 'active' then
    if v_class_status <> 'active' then
      raise exception 'ثبت‌نام فقط در کلاس فعال امکان‌پذیر است.';
    end if;

    select status
      into v_student_status
    from public.students
    where id = new.student_id;

    if not found then
      raise exception 'هنرجو پیدا نشد.';
    end if;
    if v_student_status <> 'active' then
      raise exception 'فقط هنرجوی فعال امکان عضویت در کلاس را دارد.';
    end if;

    -- Re-activation and inserts must respect capacity. Pausing/completing
    -- an existing active enrollment does not consume additional capacity.
    if tg_op = 'INSERT' then
      v_needs_capacity_check := true;
    else
      v_needs_capacity_check := old.status <> 'active';
    end if;

    if v_needs_capacity_check then
      select count(*)
        into v_active_count
      from public.class_students
      where class_id = new.class_id
        and status = 'active';

      if v_active_count >= v_capacity then
        raise exception 'ظرفیت کلاس تکمیل شده است.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists class_students_capacity_guard on public.class_students;
create trigger class_students_capacity_guard
before insert or update on public.class_students
for each row execute function private.guard_class_student_enrollment();

-- The application only needs to read roster rows and change enrollment status.
-- New enrollments must go through enroll_student_in_class().
revoke all on public.class_students from public, anon, authenticated;
grant select, update (status) on public.class_students to authenticated;

comment on function private.guard_class_student_enrollment() is
  'Validates roster writes, serializes changes by locking the parent class, and prevents capacity bypass.';
comment on trigger class_students_capacity_guard on public.class_students is
  'Enforces class capacity and enrollment invariants for every roster write path.';
