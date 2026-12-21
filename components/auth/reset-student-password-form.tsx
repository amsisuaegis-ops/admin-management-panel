"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";

export default function ResetStudentPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess(false);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setMessage("لینک بازنشانی معتبر نیست یا منقضی شده است.");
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
      const response = await fetch("/api/student-password-resets/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const result = await response.json() as { message?: string };
      setMessage(result.message ?? "بازنشانی انجام نشد.");
      setSuccess(response.ok);
      if (response.ok) {
        setPassword("");
        setConfirmation("");
      }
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
          <h1>بازنشانی گذرواژه</h1>
          <p>گذرواژه جدید حساب هنرجویی خود را تعیین کنید.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="student-reset-password">گذرواژه جدید</label>
          <input id="student-reset-password" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۸ نویسه"/>
          <label htmlFor="student-reset-password-confirm">تکرار گذرواژه</label>
          <input id="student-reset-password-confirm" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="گذرواژه را دوباره وارد کنید"/>
          {message && <p className={success ? "auth-success" : "auth-error"} role={success ? "status" : "alert"}>{message}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={pending || success || !token}>
            {pending ? "در حال بازنشانی..." : success ? "گذرواژه تغییر کرد" : "ثبت گذرواژه جدید"}
          </button>
        </form>
      </section>
    </main>
  );
}
