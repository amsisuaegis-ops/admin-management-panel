"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStudentLoginEmail } from "@/lib/auth/student-identity";

function getSafeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    if (["/login", "/access-denied"].includes(target.pathname)) return null;
    return target.pathname + target.search + target.hash;
  } catch {
    return null;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"admin" | "student">("admin");
  const [email, setEmail] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [configurationError, setConfigurationError] = useState(false);

  useEffect(() => {
    setConfigurationError(new URLSearchParams(window.location.search).get("error") === "configuration");
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (configurationError) return;
    setIsSubmitting(true);
    let supabase: ReturnType<typeof createClient> | null = null;

    try {
      supabase = createClient();
      const loginEmail = mode === "admin"
        ? email.trim().toLowerCase()
        : getStudentLoginEmail(studentCode);

      if (!loginEmail) {
        setErrorMessage("کد هنرجویی معتبر نیست.");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password
      });
      if (signInError) {
        setErrorMessage(mode === "admin" ? "ایمیل یا گذرواژه صحیح نیست." : "کد هنرجویی یا گذرواژه صحیح نیست.");
        return;
      }

      if (mode === "student") {
        const { data: userResult, error: userError } = await supabase.auth.getUser();
        if (userError || !userResult.user) {
          await supabase.auth.signOut();
          setErrorMessage("بررسی حساب هنرجویی انجام نشد.");
          return;
        }
        const { data: student, error: studentError } = await supabase
          .from("students")
          .select("status")
          .eq("auth_user_id", userResult.user.id)
          .maybeSingle();

        if (studentError || !student || student.status !== "active") {
          await supabase.auth.signOut();
          setErrorMessage("حساب هنرجویی فعال نیست. با مدیریت مجموعه تماس بگیرید.");
          return;
        }
        const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
          required_permission: "student_portal.read"
        });
        if (permissionError || allowed !== true) {
          await supabase.auth.signOut();
          setErrorMessage("دسترسی پنل هنرجویی برای این حساب فعال نیست.");
          return;
        }
        router.replace("/my-training");
        router.refresh();
        return;
      }

      const { data: adminAccess, error: permissionError } = await supabase.rpc("has_permission", {
        required_permission: "dashboard.read"
      });
      if (permissionError || adminAccess !== true) {
        await supabase.auth.signOut();
        setErrorMessage("این حساب دسترسی مدیریتی ندارد.");
        return;
      }
      const requestedPath = getSafeNextPath(new URLSearchParams(window.location.search).get("next"));
      router.replace(requestedPath ?? "/");
      router.refresh();
    } catch {
      if (supabase) {
        try { await supabase.auth.signOut(); } catch { /* Keep authentication errors generic. */ }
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
          <span><ShieldCheck size={23} aria-hidden="true"/></span>
          <div><strong>نُوا پنل</strong><small>مرکز مدیریت هوشمند</small></div>
        </div>
        <div className="auth-heading">
          <div className="auth-lock"><LockKeyhole size={21} aria-hidden="true"/></div>
          <h1>ورود به سامانه</h1>
          <p>نوع حساب خود را انتخاب کنید.</p>
        </div>
        <div className="auth-mode-switch" role="group" aria-label="نوع حساب">
          <button type="button" aria-pressed={mode === "admin"} className={mode === "admin" ? "active" : ""} onClick={() => { setMode("admin"); setErrorMessage(""); }}>مدیر و کارکنان</button>
          <button type="button" aria-pressed={mode === "student"} className={mode === "student" ? "active" : ""} onClick={() => { setMode("student"); setErrorMessage(""); }}>هنرجو</button>
        </div>
        {configurationError && <p className="auth-error" role="alert">پیکربندی سرویس احراز هویت کامل نیست. مدیر سامانه باید تنظیمات اتصال Supabase را در محیط اجرا بررسی کند؛ پس از اصلاح تنظیمات، صفحه را دوباره بارگذاری کنید.</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "admin" ? <>
            <label htmlFor="email">ایمیل حساب کاربری</label>
            <input id="email" type="email" dir="ltr" autoComplete="username" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com"/>
          </> : <>
            <label htmlFor="student-code">کد هنرجویی</label>
            <input id="student-code" type="text" dir="ltr" autoComplete="username" required maxLength={12} value={studentCode} onChange={e => setStudentCode(e.target.value.toUpperCase())} placeholder="STU-XXXXXXXX"/>
          </>}
          <label htmlFor="password">گذرواژه</label>
          <input id="password" type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="گذرواژه حساب"/>
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting || configurationError}>
            {isSubmitting ? "در حال بررسی..." : configurationError ? "ورود موقتاً غیرفعال است" : "ورود امن"}
          </button>
        </form>
        <div className="auth-footnote">
          {mode === "student" ? "برای دریافت لینک فعال‌سازی، با مدیریت مجموعه تماس بگیرید." : "ثبت‌نام عمومی غیرفعال است."}
        </div>
      </section>
    </main>
  );
}
