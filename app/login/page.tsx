"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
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
        email: email.trim(),
        password
      });

      if (error) {
        setErrorMessage("ورود انجام نشد. ایمیل و گذرواژه را بررسی کنید.");
        return;
      }

      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const safePath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/";
      router.replace(safePath);
      router.refresh();
    } catch {
      setErrorMessage("اتصال احراز هویت آماده نیست. تنظیمات محیطی را بررسی کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card">
        <div className="auth-brand"><span><ShieldCheck size={23}/></span><div><strong>نُوا پنل</strong><small>مرکز مدیریت هوشمند</small></div></div>
        <div className="auth-heading"><div className="auth-lock"><LockKeyhole size={21}/></div><h1>ورود به پنل مدیریت</h1><p>برای ادامه، با حساب کاربری مجاز وارد شوید.</p></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">آدرس ایمیل</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com"/>
          <label htmlFor="password">گذرواژه</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="گذرواژه حساب"/>
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>{isSubmitting ? "در حال بررسی..." : "ورود امن"}</button>
        </form>
        <p className="auth-footnote">ثبت‌نام از داخل این پنل ارائه نمی‌شود. حساب باید توسط مدیر ایجاد شود و پس از تخصیص نقش مجاز، امکان ورود فراهم خواهد بود.</p>
      </section>
    </main>
  );
}
