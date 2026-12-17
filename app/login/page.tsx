"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const INITIAL_ADMIN_EMAIL = "amsisu.aegis@gmail.com";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: INITIAL_ADMIN_EMAIL,
        password
      });

      if (error) {
        setErrorMessage("ورود انجام نشد. گذرواژه را بررسی کنید یا ابتدا راه‌اندازی امن مدیر اولیه را انجام دهید.");
        return;
      }

      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const safePath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/";
      router.replace(safePath);
      router.refresh();
    } catch {
      setErrorMessage("اتصال احراز هویت آماده نیست. تنظیمات محیطی پروژه را بررسی کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card">
        <div className="auth-brand">
          <span><ShieldCheck size={23} aria-hidden="true" /></span>
          <div><strong>نُوا پنل</strong><small>مرکز مدیریت هوشمند</small></div>
        </div>

        <div className="auth-heading">
          <div className="auth-lock"><LockKeyhole size={21} aria-hidden="true" /></div>
          <h1>ورود به پنل مدیریت</h1>
          <p>با حساب مدیر مجموعه وارد شوید.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">آدرس ایمیل مدیر</label>
          <input id="email" type="email" autoComplete="username" value={INITIAL_ADMIN_EMAIL} readOnly />
          <label htmlFor="password">گذرواژه</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="گذرواژه حساب"
          />
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>
            {isSubmitting ? "در حال بررسی..." : "ورود امن"}
          </button>
        </form>

        <div className="auth-footnote">
          حساب مدیر اولیه هنوز راه‌اندازی نشده است؟{" "}
          <Link href="/setup" className="auth-mode-toggle">راهنمای راه‌اندازی امن مدیر</Link>
          <p>ثبت‌نام عمومی غیرفعال است؛ نقش مدیر کل فقط از طریق فرایند کنترل‌شده پایگاه داده تخصیص می‌یابد.</p>
        </div>
      </section>
    </main>
  );
}
