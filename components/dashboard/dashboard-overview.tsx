"use client";

import { useState } from "react";
import { Activity, ArrowDownLeft, ArrowUpLeft, ChevronDown } from "lucide-react";
import { activities, bars, metrics, months } from "@/lib/dashboard-data";

export default function DashboardOverview() {
  const [search, setSearch] = useState("");
  const filteredActivities = activities.filter((item) =>
    `${item.name} ${item.action}`.toLocaleLowerCase("fa").includes(search.trim().toLocaleLowerCase("fa"))
  );

  return (
    <div className="content dashboard-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="live-dot" /> محیط نمایشی · داده‌های نمونه</div>
          <h1>داشبورد مدیریتی</h1>
          <p>نمای کلی عملکرد و وضعیت بخش‌های اصلی سامانه</p>
        </div>
        <div className="welcome-actions">
          <span className="demo-badge">نسخه نمایشی</span>
          <span className="period-select">۱۲ ماه اخیر <ChevronDown size={14} /></span>
        </div>
      </section>

      <div className="section-title-row">
        <div><h2>شاخص‌های کلیدی</h2><p>خلاصه عملکرد در یک نگاه</p></div>
        <span className="dashboard-caption">آخرین به‌روزرسانی نمایشی</span>
      </div>

      <section className="metrics-grid" aria-label="شاخص‌های کلیدی">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article className="metric-card" key={metric.label}>
              <div className="metric-top"><div className={`metric-icon ${metric.tone}`}><Icon size={18} /></div></div>
              <p className="metric-label">{metric.label}</p>
              <div className="metric-value">{metric.value}{metric.unit && <small>{metric.unit}</small>}</div>
              <div className="metric-foot">
                <span className={metric.positive ? "trend-up" : "trend-down"}>
                  {metric.positive ? <ArrowUpLeft size={13} /> : <ArrowDownLeft size={13} />} {metric.change}
                </span>
                <span>{metric.detail}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="dashboard-grid" aria-label="تحلیل عملکرد">
        <article className="panel revenue-panel">
          <div className="panel-heading"><div><h3>روند درآمد</h3><p>مقایسه عملکرد ماهانه در سال جاری</p></div><span className="panel-kicker">گزارش سالانه</span></div>
          <div className="chart-summary"><strong>۸۴۶٬۲۰۰٬۰۰۰ <small>تومان</small></strong><span className="trend-up"><ArrowUpLeft size={13} /> ۸٫۲٪</span></div>
          <div className="chart-area">
            <div className="chart-guides"><span>۱۰۰۰</span><span>۷۵۰</span><span>۵۰۰</span><span>۲۵۰</span><span>۰</span></div>
            <div className="bar-chart">{bars.map((height, i) => <div className="bar-column" key={months[i]}><div className="bar-track"><div className={`bar-fill ${i === 11 ? "bar-highlight" : ""}`} style={{ height: `${height}%` }} /></div><span>{months[i]}</span></div>)}</div>
          </div>
          <div className="chart-legend"><span><i className="legend-dot violet-dot" /> درآمد امسال</span><span><i className="legend-dot pale-dot" /> هدف درآمد</span></div>
        </article>

        <article className="panel distribution-panel">
          <div className="panel-heading"><div><h3>ترکیب کاربران</h3><p>توزیع حساب‌های کاربری</p></div><span className="panel-kicker">۲۴٫۸K حساب</span></div>
          <div className="distribution-body">
            <div className="donut-wrap"><div className="donut"><div className="donut-center"><strong>۲۴٫۸K</strong><small>کاربر کل</small></div></div></div>
            <div className="legend-list">
              <div><span><i className="legend-dot violet-dot" /> کاربران فعال</span><strong>۶۸٪</strong></div>
              <div><span><i className="legend-dot blue-dot" /> کاربران عادی</span><strong>۲۲٪</strong></div>
              <div><span><i className="legend-dot orange-dot" /> غیرفعال</span><strong>۱۰٪</strong></div>
            </div>
          </div>
        </article>
      </section>

      <section className="lower-grid" aria-label="فعالیت‌ها و سلامت سامانه">
        <article className="panel activity-panel">
          <div className="panel-heading"><div><h3>فعالیت‌های اخیر</h3><p>آخرین رویدادهای ثبت‌شده در نمونه داده</p></div><input className="table-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجوی فعالیت..." aria-label="جستجوی فعالیت‌ها" /></div>
          <div className="table-wrap"><table><thead><tr><th>کاربر</th><th>شرح فعالیت</th><th>زمان</th><th>وضعیت</th></tr></thead><tbody>
            {filteredActivities.length > 0 ? filteredActivities.map(item => <tr key={item.name}><td><div className="person-cell"><div className={`person-avatar ${item.color}`}>{item.initials}</div><strong>{item.name}</strong></div></td><td>{item.action}</td><td className="time-cell">{item.time}</td><td><span className={`status-pill ${item.status === "تکمیل شد" ? "status-done" : item.status === "در انتظار" ? "status-wait" : "status-progress"}`}>{item.status}</span></td></tr>) : <tr><td colSpan={4} className="empty-search">موردی مطابق جستجو پیدا نشد.</td></tr>}
          </tbody></table></div>
        </article>
        <article className="panel system-panel">
          <div className="panel-heading"><div><h3>سلامت سیستم</h3><p>شاخص‌های نمونه سرویس‌ها</p></div><span className="healthy-label"><i /> داده نمونه</span></div>
          <div className="health-item"><div><span className="health-indicator" /> API Gateway</div><strong>۹۹٫۹٪</strong></div>
          <div className="health-item"><div><span className="health-indicator" /> پایگاه داده</div><strong>۹۹٫۸٪</strong></div>
          <div className="health-item"><div><span className="health-indicator" /> سرویس احراز هویت</div><strong>۱۰۰٪</strong></div>
          <div className="health-item"><div><span className="health-indicator warning" /> صف پردازش</div><strong>۹۸٫۲٪</strong></div>
          <div className="system-footer"><span>وضعیت نمایشی سرویس‌ها</span><Activity size={14} /></div>
        </article>
      </section>

      <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>نسخه ۰.۱.۰ <i /> ساخته‌شده برای مدیریت هوشمند</span></footer>
    </div>
  );
}
