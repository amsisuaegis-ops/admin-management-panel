import Link from "next/link";
import { ArrowLeft, Construction, LayoutDashboard, ShieldCheck } from "lucide-react";

type ModulePlaceholderProps = { title: string; description: string };

export default function ModulePlaceholder({ title, description }: ModulePlaceholderProps) {
  return (
    <div className="content module-content">
      <div className="module-heading">
        <div>
          <div className="eyebrow"><span className="live-dot"/> ماژول ثبت‌شده در نقشه راه</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <span className="module-status-chip"><Construction size={13}/> در حال توسعه</span>
      </div>
      <section className="panel module-empty" aria-labelledby="module-state-title">
        <div className="module-empty-icon"><Construction size={22}/></div>
        <span className="module-empty-kicker"><ShieldCheck size={13}/> وضعیت شفاف پیاده‌سازی</span>
        <h2 id="module-state-title">این بخش هنوز عملیاتی نشده است</h2>
        <p>ساختار و مسیر این ماژول ایجاد شده، اما عملیات ثبت، ویرایش، حذف، گزارش‌گیری و اتصال داده هنوز تکمیل نشده‌اند. تا زمان آماده‌شدن سرویس واقعی، داده ساختگی یا دکمه نمایشی ارائه نمی‌شود.</p>
        <div className="module-empty-actions">
          <Link className="button button-primary" href="/"><LayoutDashboard size={15}/> بازگشت به داشبورد</Link>
          <Link className="module-secondary-link" href="/students">مشاهده ماژول فعال هنرجویان <ArrowLeft size={14}/></Link>
        </div>
        <span className="module-state-note">وضعیت: زیرساخت اولیه · بدون عملیات داده‌ای</span>
      </section>
    </div>
  );
}
