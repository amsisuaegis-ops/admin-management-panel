"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const INITIAL_ADMIN_EMAIL = "amsisu.aegis@gmail.com";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNoticeMessage("");
    setIsSubmitting(true);

    try {
      const supabase = createClient();

      if (mode === "setup") {
        if (password.length < 10) {
          setErrorMessage("گذرواژه باید حداقل ۱۰ نویسه داشته باشد.");
          return;
        }
        if (password !== confirmPassword) {
          setErrorMessage("تکرار گذرواژه با گذرواژه یکسان نیست.");
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: INITIAL_ADMIN_EMAIL,
          password,
          options: { data: { display_name: "مدیر مجموعه" } }
        });

        if (error) {
          setErrorMessage("ساخت حساب انجام نشد. ممکن است ثبت‌نام در تنظیمات احراز هویت غیرفعال باشد؛ با پشتیبانی پروژه تماس بگیرید.");
          return;
        }

        if (data.user?.identities?.length === 0) {
          setErrorMessage("برای این ایمیل حسابی از قبل وجود دارد. از بخش ورود استفاده کنید.");
          setMode("login");
          return;
        }

        if (data.session) {
          router.replace("/");
          router.refresh();
          return;
        }

        setNoticeMessage("درخواست ساخت حساب ثبت شد. اگر تأیید ایمیل فعال باشد، لینک تأیید به صندوق همین ایمیل ارسال می‌شود. پس از تأیید، با همین گذرواژه وارد شوید.");
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: INITIAL_ADMIN_EMAIL,
        password
      });

      if (error) {
        setErrorMessage("ورود انجام نشد. گذرواژه را بررسی کنید یا ابتدا حساب مدیر اولیه را بسازید.");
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
        <div className="auth-brand"><span><ShieldCheck size={23}/></span><div><strong>نُوا پنل</strong><small>مرکز مدیریت هوشمند</small></div></div>
        <div className="auth-heading">
          <div className="auth-lock">{mode === "login" ? <LockKeyhole size={21}/> : <UserPlus size={21}/>}</div>
          <h1>{mode === "login" ? "ورود به پنل مدیریت" : "ساخت حساب مدیر اولیه"}</h1>
          <p>{mode === "login" ? "با حساب مدیر مجموعه وارد شوید." : "این راه‌اندازی فقط برای ایمیل مالک پروژه فعال است."}</p>
        </div>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">آدرس ایمیل مدیر</label>
          <input id="email" type="email" autoComplete="email" value={INITIAL_ADMIN_EMAIL} readOnly/>
          <label htmlFor="password">گذرواژه</label>
          <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "setup" ? 10 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="گذرواژه حساب"/>
          {mode === "setup" && <>
            <label htmlFor="confirm-password">تکرار گذرواژه</label>
            <input id="confirm-password" type="password" autoComplete="new-password" required minLength={10} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="گذرواژه را دوباره وارد کنید"/>
          </>}
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          {noticeMessage && <p className="auth-notice" role="status">{noticeMessage}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>{isSubmitting ? "در حال بررسی..." : mode === "login" ? "ورود امن" : "ساخت حساب مدیر"}</button>
        </form>
        <div className="auth-footnote">
          {mode === "login" ? (
            <>حساب مدیر اولیه هنوز نساخته‌اید؟ <button type="button" className="auth-mode-toggle" onClick={() => { setMode("setup"); setErrorMessage(""); setNoticeMessage(""); }}>راه‌اندازی حساب مدیر</button></>
          ) : (
            <>حساب ساخته‌اید؟ <button type="button" className="auth-mode-toggle" onClick={() => { setMode("login"); setErrorMessage(""); setNoticeMessage(""); }}>بازگشت به ورود</button></>
          )}
          <p>نقش مدیر کل فقط برای ایمیل مالک تعیین‌شده در سمت پایگاه داده تخصیص می‌یابد؛ این فرم ثبت‌نام عمومی نیست.</p>
        </div>
      </section>
    </main>
  );
}
