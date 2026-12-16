import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="route-state">
      <div className="route-state-icon"><SearchX size={24} /></div>
      <p className="route-state-code">۴۰۴</p>
      <h1>صفحه موردنظر پیدا نشد</h1>
      <p>نشانی واردشده معتبر نیست یا صفحه جابه‌جا شده است.</p>
      <Link className="button button-primary" href="/"><ArrowRight size={16} /> بازگشت به داشبورد</Link>
    </main>
  );
}
