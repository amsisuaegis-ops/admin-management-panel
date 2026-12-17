"import Link from "next/link";
import { ArrowLeft, ExternalLink, KeyRound, ShieldCheck, UserPlus } from "lucide-react";

const bootstrapSql = `insert into public.app_user_roles (user_id, role_id)
select
  'USER_UUID'::uuid,
  id
from public.app_roles
where code = 'super_admin'
on conflict (user_id, role_id) do nothing;`;

export default function AdminSetupPage() {
  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card auth-setup-card">
        <div className="auth-brand">
          <span><ShieldCheck size={23} aria-hidden="true" /></span>
          <div><strong>نُوا پنل</strong><small>مرکز مدیریت هوشمند</small></div>
        </div>

        <div className="auth-heading">
          <div className="auth-lock"><UserPlus size={21} aria-hidden="true" /></div>
          <h1>راه‌اندازی امن مدیر اولیه</h1>
          <p>ایجاد حساب مدیر از مسیر کنترل‌شده انجام می‌شود و ثبت‌نام عمومی در دسترس نیست.</p>
        </div>

        <div className="auth-setup-intro" role="note">
          <KeyRound size={17} aria-hidden="true" />
          <p>برای جلوگیری از تصاحب حساب مدیر، گذرواژه را در فرم عمومی وارد نکنید. ابتدا حساب مالک را در پنل احراز هویت Supabase بسازید و سپس نقش مدیر کل را در پایگاه داده به همان شناسه اختصاص دهید.</p>
        </div>

        <ol className="auth-setup-steps">
          <li>
            <strong>ایجاد حساب مالک</strong>
            <p>در بخش کاربران احراز هویت، حساب ایمیل مالک پروژه را ایجاد و وضعیت تأیید ایمیل را فعال کنید.</p>
            <a href="https://supabase.com/dashboard/project/juxbfcwwxcnewagecbfg/auth/users" target="_blank" rel="noreferrer">
              باز کردن کاربران Supabase <ExternalLink size={13} aria-hidden="true" />
            </a>
          </li>
          <li>
            <strong>دریافت شناسه کاربر</strong>
            <p>UUID حساب ایجادشده را از فهرست کاربران کپی کنید. قبل از ادامه، ایمیل حساب را دوباره بررسی کنید.</p>
          </li>
          <li>
            <strong>تخصیص نقش مدیر کل</strong>
            <p>در SQL Editor پروژه، شناسه واقعی کاربر را جایگزین USER_UUID کنید و دستور زیر را اجرا کنید.</p>
            <pre className="auth-setup-code" dir="ltr"><code>{bootstrapSql}</code></pre>
            <a href="https://supabase.com/dashboard/project/juxbfcwwxcnewagecbfg/sql/new" target="_blank" rel="noreferrer">
              باز کردن SQL Editor <ExternalLink size={13} aria-hidden="true" />
            </a>
          </li>
        </ol>

        <div className="auth-setup-warning">
          این دستور فقط باید برای UUID حساب مالک تعیین‌شده اجرا شود. اجرای آن برای حساب اشتباه، دسترسی مدیر کل را به همان حساب می‌دهد.
        </div>

        <Link href="/login" className="button button-primary auth-submit auth-setup-back">
          <ArrowLeft size={15} aria-hidden="true" /> بازگشت به ورود
        </Link>

        <div className="auth-footnote">
          این صفحه فقط راهنمای راه‌اندازی است و هیچ حساب، گذرواژه یا نقشی را به‌صورت خودکار ایجاد یا تغییر نمی‌دهد.
        </div>
      </section>
    </main>
  );
}
