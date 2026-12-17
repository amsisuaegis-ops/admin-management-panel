import { Activity, CalendarDays, Users, UserRoundCheck, CircleAlert, Database } from "lucide-react";
import DashboardAnalytics from "@/components/dashboard/dashboard-analytics";

type DashboardMetrics = {
  students: number | null;
  activeStudents: number | null;
  terms: number | null;
  activeTerms: number | null;
};

function formatCount(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("fa-IR").format(value);
}

export default function DashboardOverview({ metrics }: { metrics: DashboardMetrics }) {
  const hasDataError = Object.values(metrics).some((value) => value === null);

  const cards = [
    {
      label: "کل هنرجویان",
      value: metrics.students,
      icon: Users,
      tone: "violet",
      detail: "تعداد پرونده‌های ثبت‌شده"
    },
    {
      label: "هنرجویان فعال",
      value: metrics.activeStudents,
      icon: UserRoundCheck,
      tone: "green",
      detail: "دارای وضعیت فعال"
    },
    {
      label: "کل ترم‌ها",
      value: metrics.terms,
      icon: CalendarDays,
      tone: "blue",
      detail: "شامل تمام وضعیت‌ها"
    },
    {
      label: "ترم‌های فعال",
      value: metrics.activeTerms,
      icon: Activity,
      tone: "orange",
      detail: "ترم‌های در حال برگزاری"
    }
  ];

  return (
    <div className="content dashboard-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="live-dot" /> نمای زنده اطلاعات مجموعه</div>
          <h1>داشبورد مدیریتی</h1>
          <p>خلاصه وضعیت هنرجویان و ترم‌ها بر اساس اطلاعات پایگاه داده</p>
        </div>
        <div className="welcome-actions">
          <span className="demo-badge">اطلاعات واقعی</span>
        </div>
      </section>

      <div className="section-title-row">
        <div><h2>شاخص‌های کلیدی</h2><p>آمار مستقیماً از پایگاه داده خوانده می‌شود</p></div>
        <span className="dashboard-caption">به‌روزرسانی هنگام بارگذاری صفحه</span>
      </div>

      <section className="metrics-grid" aria-label="شاخص‌های کلیدی">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article className="metric-card" key={card.label}>
              <div className="metric-top"><div className={`metric-icon ${card.tone}`}><Icon size={18} /></div></div>
              <p className="metric-label">{card.label}</p>
              <div className="metric-value">{formatCount(card.value)}</div>
              <div className="metric-foot"><span>{card.detail}</span></div>
            </article>
          );
        })}
      </section>

      <DashboardAnalytics students={metrics.students} activeStudents={metrics.activeStudents} terms={metrics.terms} activeTerms={metrics.activeTerms} />

      {hasDataError ? (
        <section className="panel system-panel" role="alert">
          <div className="panel-heading">
            <div><h3>بخشی از آمار در دسترس نیست</h3><p>برای نمایش آمار کامل، اتصال پایگاه داده و مجوز خواندن بررسی شود.</p></div>
            <CircleAlert size={20} />
          </div>
          <p>مقدار «—» یعنی دریافت آن شاخص با خطا مواجه شده است؛ عدد جایگزین یا تخمینی نمایش داده نمی‌شود.</p>
        </section>
      ) : null}

      <section className="lower-grid" aria-label="وضعیت داده‌های سامانه">
        <article className="panel system-panel">
          <div className="panel-heading">
            <div><h3>وضعیت داده‌ها</h3><p>وضعیت ماژول‌های متصل به داشبورد</p></div>
            <Database size={18} />
          </div>
          <div className="health-item"><div><span className="health-indicator" /> مدیریت هنرجویان</div><strong>متصل</strong></div>
          <div className="health-item"><div><span className="health-indicator" /> مدیریت ترم‌ها</div><strong>متصل</strong></div>
          <div className="system-footer"><span>داده‌ها با سطح دسترسی کاربر واردشده خوانده می‌شوند.</span></div>
        </article>

        <article className="panel system-panel">
          <div className="panel-heading">
            <div><h3>بخش‌های در انتظار تکمیل</h3><p>این موارد هنوز منبع داده عملیاتی ندارند.</p></div>
            <CircleAlert size={18} />
          </div>
          <div className="health-item"><div>درآمد و امور مالی</div><strong>در انتظار پیاده‌سازی</strong></div>
          <div className="health-item"><div>کلاس‌ها و جلسات</div><strong>در انتظار پیاده‌سازی</strong></div>
          <div className="health-item"><div>درخواست‌های ثبت‌نام</div><strong>در انتظار پیاده‌سازی</strong></div>
          <div className="system-footer"><span>تا زمان اتصال جداول، عدد ساختگی نمایش داده نمی‌شود.</span></div>
        </article>
      </section>

      <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>نسخه ۰.۱.۰ <i /> مدیریت یکپارچه مجموعه</span></footer>
    </div>
  );
}
