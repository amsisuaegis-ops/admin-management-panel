import { Construction } from "lucide-react";

type ModulePlaceholderProps = { title: string; description: string };

export default function ModulePlaceholder({ title, description }: ModulePlaceholderProps) {
  return (
    <div className="content module-content">
      <div className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> ساختار ماژول آماده است</div><h1>{title}</h1><p>{description}</p></div></div>
      <section className="panel module-empty" aria-labelledby="module-state-title">
        <div className="module-empty-icon"><Construction size={24}/></div>
        <h2 id="module-state-title">این بخش در مرحله پیاده‌سازی است</h2>
        <p>مسیر مستقل، پوسته مشترک و ساختار ماژول ایجاد شده‌اند. قابلیت‌های عملیاتی این بخش پس از نهایی‌شدن مدل داده و مجوزها اضافه می‌شوند.</p>
        <span className="module-state-note">نسخه پایه · بدون داده عملیاتی</span>
      </section>
    </div>
  );
}
