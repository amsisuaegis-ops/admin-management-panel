-- Enforce active-class scheduling and prevent overlapping scheduled sessions.
-- Locking the parent class serializes concurrent inserts/updates for the same class.
create or replace function private.guard_class_session_schedule()
returns trigger
language plpgsql
set search_path = public, private, pg_temp
as $$
declare
  v_class_status text;
  v_conflict boolean;
begin
  if tg_op = 'UPDATE' then
    if old.status <> new.status and old.status <> 'scheduled' then
      raise exception 'وضعیت نهایی جلسه قابل بازگشت یا تغییر نیست.';
    end if;
  end if;

  if new.status = 'scheduled' then
    select status into v_class_status
    from public.classes
    where id = new.class_id
    for update;

    if not found then
      raise exception 'کلاس انتخاب‌شده پیدا نشد.';
    end if;
    if v_class_status <> 'active' then
      raise exception 'زمان‌بندی جلسه فقط برای کلاس فعال امکان‌پذیر است.';
    end if;

    select exists (
      select 1
      from public.class_sessions s
      where s.class_id = new.class_id
        and s.id <> new.id
        and s.status = 'scheduled'
        and tstzrange(s.starts_at, s.ends_at, '[)')
            && tstzrange(new.starts_at, new.ends_at, '[)')
    ) into v_conflict;

    if v_conflict then
      raise exception 'بازه زمانی جلسه با جلسه برنامه‌ریزی‌شده دیگری تداخل دارد.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists class_sessions_schedule_guard on public.class_sessions;
create trigger class_sessions_schedule_guard
before insert or update of class_id, starts_at, ends_at, status
on public.class_sessions
for each row execute function private.guard_class_session_schedule();

comment on function private.guard_class_session_schedule() is
  'Serializes scheduled session writes per class and rejects inactive-class scheduling or overlapping scheduled sessions.';
