"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SetStudentPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (password.length < 8) {
      setErrorMessage("گذرواژه باید حداقل ۸ نویسه داشته باشد.");
      return;
    }
    if (password !== confirmation) {
      setErrorMessage("تکرار گذرواژه با مقدار اول یکسان نیست.");
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage("ثبت گذرواژه انجام نشد. دوباره تلاش کنید.");
        return;
      }
      router.replace("/my-training");
      router.refresh();
    } catch {
      setErrorMessage("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card">
        <div className="auth-brand">
          <span><ShieldCheck size={23} aria-hidden="true"/></span>
          <div><strong>نُوا پنل</strong><small>فضای اختصاصی هنرجو</small></div>
        </div>
        <div className="auth-heading">
          <div className="auth-lock"><KeyRound size={21} aria-hidden="true"/></div>
          <h1>فعال‌سازی حساب هنرجویی</h1>
          <p>برای ورودهای بعدی، یک گذرواژه امن برای حساب خود تعیین کنید.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="student-password">گذرواژه جدید</label>
          <input
            id="student-password"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="حداقل ۸ نویسه"
          />
          <label htmlFor="student-password-confirm">تکرار گذرواژه</label>
          <input
            id="student-password-confirm"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="گذرواژه را دوباره وارد کنید"
          />
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={pending}>
            {pending ? "در حال ثبت..." : "فعال‌سازی و ورود به پنل"}
          </button>
        </form>
      </section>
    </main>
  );
}
