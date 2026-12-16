# راه‌اندازی نخستین مدیر نُوا پنل

این فرایند برای ایجاد نخستین مدیر کل به‌صورت کنترل‌شده است. هیچ حسابی به‌صورت خودکار مدیر نمی‌شود و ثبت‌نام عمومی نباید فعال باشد.

## ۱. ایجاد حساب مالک

1. وارد Supabase Dashboard پروژه **Nova Admin Panel** شوید.
2. از بخش Authentication > Users یک کاربر جدید ایجاد کنید.
3. آدرس ایمیل خودتان را وارد کنید و حساب را تأییدشده ایجاد کنید.
4. شناسه UUID همان کاربر را از فهرست کاربران کپی کنید.

## ۲. تخصیص نقش مدیر کل

در SQL Editor همان پروژه، دستور زیر را اجرا کنید. مقدار USER_UUID را با UUID کاربر مرحله قبل جایگزین کنید:

```sql
insert into public.app_user_roles (user_id, role_id)
select
  'USER_UUID'::uuid,
  id
from public.app_roles
where code = 'super_admin'
on conflict (user_id, role_id) do nothing;
```

این عملیات فقط توسط مدیر پایگاه داده انجام می‌شود؛ کاربران عادی اجازه تخصیص نقش به خود یا دیگران را از طریق API ندارند.

## ۳. بررسی نتیجه

```sql
select p.email, r.code, r.name, ur.granted_at
from public.app_user_roles ur
join public.profiles p on p.id = ur.user_id
join public.app_roles r on r.id = ur.role_id
where p.id = 'USER_UUID'::uuid;
```

پس از تنظیم متغیرهای محیطی برنامه و ایجاد حساب نخستین مدیر، ورود از مسیر /login امکان‌پذیر است.

## نکات امنیتی

- ثبت‌نام عمومی را فعال نکنید.
- هیچ کلید service_role یا Secret API Key را در مرورگر، مخزن Git یا متغیر NEXT_PUBLIC_* قرار ندهید.
- برای هر مدیر بعدی از فرایند دعوت/ایجاد حساب و تخصیص نقش توسط مدیر مجاز استفاده کنید.
- حذف حساب یا تغییر نقش‌ها باید از عملیات سمت سرور و همراه با ثبت ممیزی انجام شود.
