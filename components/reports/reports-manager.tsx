"use client";

import { Download, FileBarChart2 } from "lucide-react";

export type ReportMetric = { label: string; value: number | null; detail: string };
export default function ReportsManager({ metrics, generatedAt, canExport, hasErrors }: {
  metrics: ReportMetric[];
  generatedAt: string;
  canExport: boolean;
  hasErrors: boolean;
}) {
  function exportCsv() {
    if (!canExport) return;
    const rows = [["شاخص", "مقدار", "توضیح"], ...metrics.map((item) => [
      item.label,
      item.value === null ? "دردسترس‌نیست" : String(item.value),
      item.detail
    ])];
    const csv = "\uFEFF" + rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `nova-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="content reports-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="live-dot" /> گزارش مبتنی بر داده‌های واقعی</div>
          <h1>گزارش‌های مدیریتی</h1>
          <p>نمای عملیاتی هنرجویان، کلاس‌ها، برنامه‌ها و فعالیت‌های ثبت‌شده در سامانه.</p>
        </div>
        {canExport && <button type="button" className="button button-primary" onClick={exportCsv}><Download size={15}/> دریافت CSV</button>}
      </section>
      {hasErrors && <section className="panel" role="alert" style={{ marginBottom: 16 }}>
        <strong>برخی شاخص‌ها دریافت نشدند.</strong>
        <p style={{ color: "var(--muted)", fontSize: 12, marginBottom: 0 }}>برای موارد ناموجود، عدد تخمینی نمایش داده نمی‌شود. مجوزهای گزارش و اتصال پایگاه داده را بررسی کنید.</p>
      </section>}
      <section className="metrics-grid" aria-label="شاخص‌های گزارش">
        {metrics.map((metric) => (
          <article className="metric-card report-metric" key={metric.label}>
            <div className="metric-top"><div className="metric-icon violet"><FileBarChart2 size={18}/></div></div>
            <p className="metric-label">{metric.label}</p>
            <div className="metric-value">{metric.value === null ? "—" : new Intl.NumberFormat("fa-IR").format(metric.value)}</div>
            <div className="metric-foot"><span>{metric.detail}</span></div>
          </article>
        ))}
      </section>
      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-heading">
          <div><h3>جزئیات شاخص‌ها</h3><p>مقادیر مستقیماً از پایگاه داده خوانده شده‌اند.</p></div>
          <span className="healthy-label"><i/> گزارش زنده</span>
        </div>
        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table>
            <thead><tr><th>شاخص</th><th>مقدار</th><th>توضیح</th></tr></thead>
            <tbody>{metrics.map((metric) => <tr key={metric.label}>
              <td>{metric.label}</td>
              <td>{metric.value === null ? "دریافت نشد" : new Intl.NumberFormat("fa-IR").format(metric.value)}</td>
              <td>{metric.detail}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="system-footer"><span>آخرین دریافت: {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(generatedAt))}</span><span>زمان محلی دستگاه</span></div>
      </section>
    </div>
  );
}
