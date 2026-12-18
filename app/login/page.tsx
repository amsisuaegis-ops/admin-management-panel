"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function getSafeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;

  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    if (["/login", "/setup", "/access-denied"].includes(target.pathname)) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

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

    let supabase: ReturnType<typeof createClient> | null = null;

    try {
      supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password
      });

      if (signInError) {
        setErrorMessage("ایمیل یا گذرواژه صحیح نیست.");
        return;
      }

      const [adminAccess, studentAccess] = await Promise.all([
        supabase.rpc("has_permission", { required_permission: "dashboard.read" }),
        supabase.rpc("has_permission", { required_permission: "student_portal.read" })
      ]);

      if (adminAccess.error || studentAccess.error) {
        await supabase.auth.signOut();
        setErrorMessage("بررسی دسترسی حساب انجام نشد. کمی بعد دوباره تلاش کنید.");
        return;
      }

      if (adminAccess.data === true) {
        const requestedPath = getSafeNextPath(new URLSearchParams(window.location.search).get("next"));
        router.replace(requestedPath ?? "/");
        router.refresh();
        return;
      }

      if (studentAccess.data === true) {
        router.replace("/my-training");
        router.refresh();
        return;
      }

      await supabase.auth.signOut();
      setErrorMessage("برای این حساب دسترسی فعال تعریف نشده است. با مدیریت مجموعه تماس بگیرید.");
    } catch {
      if (supabase) {
        try {
          await supabase.auth.signOut();
        } catch {
          // Keep the user-facing authentication error generic.
        }
      }
      setErrorMessage("اتصال به سامانه ورود برقرار نشد. دوباره تلاش کنید.");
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
          <h1>ورود به سامانه</h1>
          <p>مدیران و هنرجویان با حساب اختصاصی خود وارد شوند.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">ایمیل حساب کاربری</label>
          <input
            id="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
          />
          <label htmlFor="password">گذرواژه</label>
          <input
            id="password"
            type="password"
            dir="ltr"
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
          حساب هنرجویی باید از سوی مدیریت مجموعه ایجاد و به پرونده هنرجو متصل شود.
          <p>برای راه‌اندازی اولیه مدیر سامانه، از <Link href="/setup" className="auth-mode-toggle">راهنمای مدیر اولیه</Link> استفاده کنید.</p>
          <p>ثبت‌نام عمومی غیرفعال است.</p>
        </div>
      </section>
    </main>
  );
}
