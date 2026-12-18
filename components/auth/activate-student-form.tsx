"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getStudentLoginEmail } from "@/lib/auth/student-identity";

export default function ActivateStudentForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setMessage("لینک فعال‌سازی معتبر نیست یا منقضی شده است.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setMessage("گذرواژه باید بین ۸ تا ۱۲۸ نویسه باشد.");
      return;
    }
    if (password !== confirmation) {
      setMessage("تکرار گذرواژه با مقدار اول یکسان نیست.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/student-invitations/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const result = await response.json() as { message?: string; studentCode?: string };
      if (!response.ok || !result.studentCode) {
        setMessage(result.message ?? "فعال‌سازی انجام نشد. دوباره تلاش کنید.");
        return;
      }

      const loginEmail = getStudentLoginEmail(result.studentCode);
      if (!loginEmail) {
        setMessage("حساب ساخته شد، اما ورود خودکار انجام نشد. با کد هنرجویی وارد شوید.");
        return;
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (error) {
        setMessage("حساب فعال شد. اکنون از صفحه ورود با کد هنرجویی و گذرواژه وارد شوید.");
        return;
      }
      router.replace("/my-training");
      router.refresh();
    } catch {
      setMessage("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card">
        <div className="auth-brand"><span><ShieldCheck size={23}/></span><div><strong>نُوا پنل</strong><small>فضای اختصاصی هنرجو</small></div></div>
        <div className="auth-heading">
          <div className="auth-lock"><KeyRound size={21}/></div>
          <h1>فعال‌سازی حساب هنرجویی</h1>
          <p>برای ورودهای بعدی، گذرواژه اختصاصی خود را تعیین کنید.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="student-new-password">گذرواژه جدید</label>
          <input id="student-new-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۸ نویسه"/>
          <label htmlFor="student-new-password-confirm">تکرار گذرواژه</label>
          <input id="student-new-password-confirm" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="گذرواژه را دوباره وارد کنید"/>
          {message && <p className="auth-error" role="alert">{message}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={pending || !token}>
            {pending ? "در حال فعال‌سازی..." : "فعال‌سازی حساب و ورود"}
          </button>
        </form>
      </section>
    </main>
  );
}
