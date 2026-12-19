-- Staff-managed enrollment intake with explicit review and atomic conversion to a student.
insert into public.app_permissions (permission_key, module, description) values
  ('enrollment_requests.create', 'enrollment_requests', 'ثبت درخواست ثبت‌نام'),
  ('enrollment_requests.update', 'enrollment_requests', 'بررسی و تغییر وضعیت درخواست ثبت‌نام')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p
  on p.permission_key in ('enrollment_requests.create', 'enrollment_requests.update')
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

create table public.enrollment_requests (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 80),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 100),
  phone text not null check (phone ~ '^[0-9+() -]{7,24}$'),
  email text check (
    email is null or (
      char_length(email) <= 254
      and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    )
  ),
  preferred_style_id uuid references public.sports_styles(id) on delete set null,
  requested_class_id uuid references public.classes(id) on delete set null,
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'pending'
    check (status in ('pending', 'reviewing', 'accepted', 'rejected', 'converted')),
  student_id uuid references public.students(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollment_requests_conversion_state_check check (
    (status = 'converted' and student_id is not null)
    or (status <> 'converted' and student_id is null)
  ),
  constraint enrollment_requests_review_state_check check (
    (status in ('accepted', 'rejected', 'converted') and reviewed_at is not null and reviewed_by is not null)
    or (status in ('pending', 'reviewing') and reviewed_at is null and reviewed_by is null)
  )
);

create index enrollment_requests_status_created_idx
  on public.enrollment_requests(status, created_at desc);
create index enrollment_requests_preferred_style_id_idx
  on public.enrollment_requests(preferred_style_id)
  where preferred_style_id is not null;
create index enrollment_requests_class_id_idx
  on public.enrollment_requests(requested_class_id)
  where requested_class_id is not null;
create index enrollment_requests_student_id_uidx
  on public.enrollment_requests(student_id)
  where student_id is not null;
create index enrollment_requests_created_by_idx
  on public.enrollment_requests(created_by);
create index enrollment_requests_reviewed_by_idx
  on public.enrollment_requests(reviewed_by)
  where reviewed_by is not null;
create trigger enrollment_requests_set_updated_at
before update on public.enrollment_requests
for each row execute function private.set_updated_at();

alter table public.enrollment_requests enable row level security;

create policy "enrollment_requests_read_authorized"
on public.enrollment_requests for select to authenticated
using ((select private.has_permission('enrollment_requests.read')));

create policy "enrollment_requests_create_authorized"
on public.enrollment_requests for insert to authenticated
with check (
  (select private.has_permission('enrollment_requests.read'))
  and (select private.has_permission('enrollment_requests.create'))
  and created_by = (select auth.uid())
  and status = 'pending'
  and student_id is null
);

create policy "enrollment_requests_update_authorized"
on public.enrollment_requests for update to authenticated
using (
  (select private.has_permission('enrollment_requests.read'))
  and (select private.has_permission('enrollment_requests.update'))
)
with check (
  (select private.has_permission('enrollment_requests.read'))
  and (select private.has_permission('enrollment_requests.update'))
  and status <> 'converted'
  and student_id is null
);

revoke all on public.enrollment_requests from anon, authenticated;
grant select on public.enrollment_requests to authenticated;
grant insert (
  first_name,
  last_name,
  phone,
  email,
  preferred_style_id,
  requested_class_id,
  notes,
  created_by
) on public.enrollment_requests to authenticated;
grant update (
  first_name,
  last_name,
  phone,
  email,
  preferred_style_id,
  requested_class_id,
  notes
) on public.enrollment_requests to authenticated;

-- The existing audit trigger records field names only; personal values and notes are excluded.
create trigger audit_enrollment_requests_changes
after insert or update or delete on public.enrollment_requests
for each row execute function private.audit_row_change();

create or replace function public.review_enrollment_request(
  p_request_id uuid,
  p_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $review$
declare
  v_current_status text;
begin
  if auth.uid() is null then
    raise exception 'نشست کاربری معتبر نیست.';
  end if;

  if not private.has_permission('enrollment_requests.read')
     or not private.has_permission('enrollment_requests.update') then
    raise exception 'برای بررسی درخواست ثبت‌نام مجوز کافی ندارید.';
  end if;

  if p_status is null or p_status not in ('pending', 'reviewing', 'accepted', 'rejected') then
    raise exception 'وضعیت انتخاب‌شده معتبر نیست.';
  end if;

  select status
    into v_current_status
  from public.enrollment_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'درخواست ثبت‌نام پیدا نشد.';
  end if;

  if p_status = v_current_status then
    return v_current_status;
  end if;

  if not (
    (v_current_status = 'pending' and p_status in ('reviewing', 'accepted', 'rejected'))
    or (v_current_status = 'reviewing' and p_status in ('pending', 'accepted', 'rejected'))
    or (v_current_status = 'accepted' and p_status = 'rejected')
    or (v_current_status = 'rejected' and p_status = 'pending')
  ) then
    raise exception 'تغییر وضعیت از حالت فعلی به وضعیت درخواستی مجاز نیست.';
  end if;

  update public.enrollment_requests
  set status = p_status,
      reviewed_by = case when p_status in ('accepted', 'rejected') then auth.uid() else null end,
      reviewed_at = case when p_status in ('accepted', 'rejected') then now() else null end
  where id = p_request_id;

  return p_status;
end;
$review$;

revoke all on function public.review_enrollment_request(uuid, text) from public, anon;
grant execute on function public.review_enrollment_request(uuid, text) to authenticated;

create or replace function public.convert_enrollment_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.enrollment_requests%rowtype;
  v_student_id uuid;
begin
  if auth.uid() is null then
    raise exception 'نشست کاربری معتبر نیست.';
  end if;

  if not private.has_permission('enrollment_requests.read')
     or not private.has_permission('enrollment_requests.update')
     or not private.has_permission('students.create') then
    raise exception 'برای تبدیل درخواست به پرونده هنرجو مجوز کافی ندارید.';
  end if;

  select *
    into v_request
  from public.enrollment_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'درخواست ثبت‌نام پیدا نشد.';
  end if;

  if v_request.status <> 'accepted' then
    raise exception 'ابتدا باید درخواست را تأیید کنید.';
  end if;

  insert into public.students (
    first_name,
    last_name,
    phone,
    email,
    status,
    created_by
  )
  values (
    v_request.first_name,
    v_request.last_name,
    v_request.phone,
    v_request.email,
    'active',
    auth.uid()
  )
  returning id into v_student_id;

  if v_request.requested_class_id is not null then
    if not private.has_permission('classes.update') then
      raise exception 'برای ثبت هنرجو در کلاس انتخاب‌شده مجوز کافی ندارید.';
    end if;
    perform public.enroll_student_in_class(v_request.requested_class_id, v_student_id);
  end if;

  update public.enrollment_requests
  set status = 'converted',
      student_id = v_student_id,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;

  return v_student_id;
end;
$$;

revoke all on function public.convert_enrollment_request(uuid) from public, anon;
grant execute on function public.convert_enrollment_request(uuid) to authenticated;

comment on table public.enrollment_requests is
  'Staff-managed enrollment intake. Requests are reviewed and atomically converted into student records; personal values are excluded from audit metadata.';
comment on function public.convert_enrollment_request(uuid) is
  'Atomically creates an active student from an accepted enrollment request and enrolls them in the requested class when one was selected.';
