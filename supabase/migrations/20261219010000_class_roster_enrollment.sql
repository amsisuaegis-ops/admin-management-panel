-- Atomic class enrollment with capacity enforcement.
create or replace function public.enroll_student_in_class(p_class_id uuid, p_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_capacity integer;
  v_class_status text;
  v_student_status text;
  v_active_count integer;
  v_existing_status text;
begin
  if auth.uid() is null then
    raise exception 'نشست کاربری معتبر نیست.';
  end if;
  if not private.has_permission('classes.update') then
    raise exception 'برای ثبت‌نام در کلاس مجوز کافی ندارید.';
  end if;

  select capacity, status into v_capacity, v_class_status
  from public.classes
  where id = p_class_id
  for update;

  if not found then
    raise exception 'کلاس پیدا نشد.';
  end if;
  if v_class_status <> 'active' then
    raise exception 'ثبت‌نام فقط در کلاس فعال امکان‌پذیر است.';
  end if;

  select status into v_student_status
  from public.students
  where id = p_student_id;
  if not found then
    raise exception 'هنرجو پیدا نشد.';
  end if;
  if v_student_status <> 'active' then
    raise exception 'فقط هنرجوی فعال امکان ثبت‌نام دارد.';
  end if;

  select status into v_existing_status
  from public.class_students
  where class_id = p_class_id and student_id = p_student_id;

  if v_existing_status = 'active' then
    raise exception 'این هنرجو هم‌اکنون عضو این کلاس است.';
  end if;

  select count(*) into v_active_count
  from public.class_students
  where class_id = p_class_id and status = 'active';

  if v_active_count >= v_capacity then
    raise exception 'ظرفیت کلاس تکمیل شده است.';
  end if;

  insert into public.class_students(class_id, student_id, status, joined_at, created_by)
  values (p_class_id, p_student_id, 'active', now(), auth.uid())
  on conflict (class_id, student_id)
  do update set status = 'active', joined_at = now(), created_by = auth.uid();
end;
$$;

revoke all on function public.enroll_student_in_class(uuid, uuid) from public, anon;
grant execute on function public.enroll_student_in_class(uuid, uuid) to authenticated;

create or replace function private.prevent_class_capacity_below_enrollment()
returns trigger
language plpgsql
set search_path = public, private, pg_temp
as $$
declare
  v_active_count integer;
begin
  if new.capacity < old.capacity then
    select count(*) into v_active_count
    from public.class_students
    where class_id = old.id and status = 'active';
    if new.capacity < v_active_count then
      raise exception 'ظرفیت جدید از تعداد هنرجویان فعال کمتر است.';
    end if;
  end if;
  return new;
end;
$$;

create trigger classes_capacity_guard
before update of capacity on public.classes
for each row execute function private.prevent_class_capacity_below_enrollment();

comment on function public.enroll_student_in_class(uuid, uuid) is
  'Atomically enrolls an active student into an active class without exceeding its capacity.';
