import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function AccessDeniedPage() {
  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card access-denied-card">
        <div className="auth-lock access-denied-icon"><ShieldAlert size={24}/></div>
        <h1>دسترسی مجاز نیست</h1>
        <p>برای مشاهده این بخش، حساب شما باید فعال باشد و مجوز لازم را داشته باشد.</p>
        <p className="auth-footnote">در صورت نیاز، با مدیر سامانه تماس بگیرید تا وضعیت حساب و نقش‌های شما بررسی شود.</p>
        <Link className="button button-primary auth-submit" href="/login">بازگشت به ورود</Link>
      </section>
    </main>
  );
}
