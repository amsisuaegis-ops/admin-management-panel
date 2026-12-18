-- Add sport-school domain permissions before enabling the corresponding routes.
insert into public.app_permissions (permission_key, module, description) values
  ('students.read', 'students', 'مشاهده پرونده هنرجویان'),
  ('terms.read', 'terms', 'مشاهده ترم‌ها'),
  ('classes.read', 'classes', 'مشاهده کلاس‌ها و جلسات'),
  ('sports.read', 'sports', 'مشاهده سبک‌های ورزشی'),
  ('pricing.read', 'pricing', 'مشاهده تعرفه‌ها و شهریه'),
  ('enrollment_requests.read', 'enrollment_requests', 'مشاهده درخواست‌های ثبت‌نام'),
  ('exercises.read', 'exercises', 'مشاهده تمرین‌ها'),
  ('announcements.read', 'announcements', 'مشاهده اعلان‌ها'),
  ('reminders.read', 'reminders', 'مشاهده یادآوری‌ها'),
  ('banners.read', 'banners', 'مشاهده تبلیغات و بنرها'),
  ('telegram.read', 'telegram', 'مشاهده تنظیمات تلگرام')
on conflict (permission_key) do nothing;

-- Full administrative roles receive the new read permissions.
insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'students.read', 'terms.read', 'classes.read', 'sports.read',
  'pricing.read', 'enrollment_requests.read', 'exercises.read',
  'announcements.read', 'reminders.read', 'banners.read', 'telegram.read'
)
where r.code in ('super_admin', 'admin')
on conflict do nothing;

-- Unit managers can view the core teaching workflow.
insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'students.read', 'terms.read', 'classes.read', 'sports.read',
  'pricing.read', 'enrollment_requests.read', 'exercises.read'
)
where r.code = 'manager'
on conflict do nothing;

-- Support staff can review student records, classes and incoming registrations.
insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'students.read', 'classes.read', 'enrollment_requests.read', 'announcements.read'
)
where r.code = 'support'
on conflict do nothing;

comment on table public.app_permissions is
  'Permission catalog for application modules and actions, including sport-school management.';
