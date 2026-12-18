import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";

export default function AccessDeniedPage() {
  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card access-denied-card">
        <div className="auth-lock access-denied-icon"><ShieldAlert size={24}/></div>
        <h1>دسترسی مجاز نیست</h1>
        <p>برای مشاهده این بخش، حساب شما باید فعال باشد و مجوز لازم را داشته باشد.</p>
        <p className="auth-footnote">حساب فعلی مجوز این بخش را ندارد. برای تغییر حساب، ابتدا خارج شوید و سپس با حساب مدیر وارد شوید.</p>
        <div className="student-modal-actions"><SignOutButton/><Link className="button button-light" href="/login">بازگشت به ورود</Link></div>
      </section>
    </main>
  );
}
