# نُوا پنل | Admin Management Panel

پنل مدیریتی فارسی و راست‌چین بر پایه Next.js App Router، React و TypeScript.

## وضعیت فعلی
این مخزن در مرحله توسعه است. رابط کاربری پایه و مسیرهای اصلی ایجاد شده‌اند، اما داده‌های کاربران، نقش‌ها و داشبورد هنوز نمونه هستند. هیچ عملیات مدیریتی یا مجوز نمایشی را نباید کنترل امنیتی واقعی تلقی کرد.

- پوسته مدیریتی مشترک و رابط RTL
- داشبورد و صفحات کاربران و نقش‌ها با داده آزمایشی
- مسیرهای اولیه گزارش‌ها، پروژه‌ها، سفارش‌ها، مالی، فعالیت‌ها، ماژول‌ها و تنظیمات
- وضعیت‌های بارگذاری، خطا و ۴۰۴
- TypeScript strict و ESLint
- کنترل کیفیت خودکار در GitHub Actions

**پیاده‌سازی شده در لایه زیرساخت:** اتصال Supabase، ورود با ایمیل و گذرواژه، نشست SSR مبتنی بر Cookie، کنترل مجوز هر مسیر در Proxy سمت سرور، پروفایل، کاتالوگ نقش/مجوز، RLS و ساختار پایه Audit Log.

**هنوز پیاده‌سازی نشده:** CRUD و API واقعی ماژول‌ها، مدیریت عملیاتی کاربران و نقش‌ها، ثبت واقعی رخدادهای ممیزی، آزمون‌های یکپارچه و E2E، تنظیمات نهایی Auth و استقرار Production. محتوای فعلی داشبورد و صفحات کاربران/نقش‌ها همچنان داده نمونه است.

## فناوری‌ها
- Next.js 16 App Router با runtime سروری
- React 19
- TypeScript
- ESLint 9
- Lucide React
- Supabase PostgreSQL و Auth
- @supabase/ssr و @supabase/supabase-js

## نیازمندی و راه‌اندازی محلی
Node.js نسخه 22 یا بالاتر توصیه می‌شود. فایل .env.example را به .env.local کپی و مقادیر پروژه Supabase را در آن وارد کنید؛ سپس وابستگی‌ها را نصب کنید.

```bash
cp .env.example .env.local
npm install
npm run dev
```

سپس `http://localhost:3000` را باز کنید.

## بررسی کیفیت
```bash
npm run lint
npm run typecheck
npm run build
npm audit --audit-level=high
``

## بک‌اند Supabase
پروژه مستقل Supabase با نام Nova Admin Panel در منطقه eu-central-1 (فرانکفورت) ساخته شده است.

- Project Ref: juxbfcwwxcnewagecbfg
- API URL: https://juxbfcwwxcnewagecbfg.supabase.co
- متغیرهای لازم: NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- مهاجرت‌های اعمال‌شده در supabase/migrations نگهداری می‌شوند.
- برای ایجاد نخستین مدیر کل، راهنمای docs/operations/INITIAL_ADMIN_BOOTSTRAP.md را اجرا کنید.
- فقط Publishable Key مجاز است در تنظیمات NEXT_PUBLIC قرار بگیرد؛ کلیدهای Secret و service_role نباید وارد کد مرورگر یا Git شوند.
- پروژه Supabase موجود StudyHub به این برنامه متصل نیست.

## استقرار روی Cloudflare Workers
برنامه اصلی با OpenNext روی Cloudflare Workers اجرا می‌شود؛ GitHub Pages صرفاً پیش‌نمایش HTML ثابت است و نسخه کامل Next.js را اجرا نمی‌کند.

برای فعال‌کردن استقرار خودکارِ دستی، در تنظیمات مخزن GitHub و بخش **Settings → Secrets and variables → Actions** این چهار Secret را تعریف کنید:

- `CLOUDFLARE_API_TOKEN`: توکن API با دسترسی استقرار Workers برای حساب موردنظر
- `CLOUDFLARE_ACCOUNT_ID`: شناسه حساب Cloudflare
- `NEXT_PUBLIC_SUPABASE_URL`: آدرس پروژه Supabase
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: کلید عمومی Publishable پروژه Supabase
- `SUPABASE_SECRET_KEY`: کلید محرمانه Supabase برای API دعوت هنرجو؛ این مقدار را فقط در Cloudflare Worker → Settings → Variables and Secrets به‌صورت Secret ثبت کنید. هرگز آن را در GitHub، کد مرورگر یا متغیر `NEXT_PUBLIC_*` قرار ندهید.

سپس از **Actions → Deploy to Cloudflare Workers → Run workflow** استقرار را به‌صورت دستی اجرا کنید. Workflow فقط با درخواست دستی اجرا می‌شود و هیچ استقرار یا هزینه‌ای را بدون اقدام شما آغاز نمی‌کند. نام Worker برابر `nova-admin-management-panel` است.

برای پیش‌نمایش محلی در محیط Workers:
```bash
npm run preview
```

## اصول معماری و امنیت
1. رابط کاربری، منطق دامنه و دسترسی به داده از یکدیگر جدا باشند.
2. تمام عملیات محافظت‌شده باید سمت سرور احراز هویت و مجوزسنجی شوند.
3. هیچ راز، کلید خصوصی یا فایل محیطی واقعی در Git ثبت نشود.
4. ورودی‌ها در مرز API اعتبارسنجی و خطاها به‌شکل امن مدیریت شوند.
5. عملیات حساس در Audit Log غیرقابل‌دستکاری برای کاربران عادی ثبت شوند.
6. تغییرات پایگاه داده نسخه‌بندی و قابل مهاجرت باشند.
7. داده آزمایشی از داده عملیاتی کاملاً تفکیک شود.

## نقشه راه
1. تثبیت runtime سروری و کنترل کیفیت — انجام شده
2. انتخاب Supabase و ایجاد پروژه مستقل — انجام شده
3. مدل پایه داده، RLS و RBAC — انجام شده
4. ورود، نشست SSR و کنترل مجوز مسیرها — پیاده‌سازی شده؛ bootstrap مدیر اول باقی است
5. APIهای امن و عملیات CRUD هر ماژول
6. جایگزینی تدریجی داده‌های نمونه با داده واقعی
7. تست‌های واحد، یکپارچه، E2E و امنیت
8. تنظیم Auth، استقرار Production، پایش و پشتیبان‌گیری

## مجوز
این مخزن عمومی است؛ هیچ راز، کلید خصوصی یا داده واقعی کاربران نباید در آن قرار گیرد.
