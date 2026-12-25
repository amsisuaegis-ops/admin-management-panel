import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";

export default function AccessDeniedPage() {
  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card access-denied-card">
        <div className="auth-lock access-denied-icon"><ShieldAlert size={24}/></div>
        <h1>دسترسی مجاز نیست</h1>
        <p>این صفحه در دسترس حساب فعلی نیست. دسترسی به بخش‌های سامانه بر اساس نوع حساب و مجوزهای آن تعیین می‌شود.</p>
        <p className="auth-footnote">اگر هنرجو هستید، از گزینه «هنرجو» در صفحه ورود استفاده کنید. مدیران برای مشاهده اطلاعات هنرجو باید از پیش‌نمایش پرونده در بخش مدیریت هنرجویان استفاده کنند.</p>
        <div className="student-modal-actions"><SignOutButton/><Link className="button button-light" href="/login">بازگشت به ورود</Link></div>
      </section>
    </main>
  );
}
