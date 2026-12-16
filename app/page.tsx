"use client";

import { useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowUpLeft, Bell, Blocks, ChevronDown,
  CircleHelp, Command, CreditCard, Download, FileBarChart, FolderKanban,
  LayoutDashboard, LifeBuoy, Menu, MoreHorizontal, Search, Settings,
  ShieldCheck, ShoppingBag, Users, Wallet, X, Zap
} from "lucide-react";

const navGroups = [
  { title: "نمای کلی", items: [{ label: "داشبورد", icon: LayoutDashboard }, { label: "تحلیل و گزارش‌ها", icon: FileBarChart }] },
  { title: "مدیریت", items: [{ label: "کاربران", icon: Users }, { label: "نقش‌ها و دسترسی‌ها", icon: ShieldCheck }, { label: "پروژه‌ها", icon: FolderKanban }, { label: "سفارش‌ها", icon: ShoppingBag }, { label: "مالی و پرداخت‌ها", icon: Wallet }] },
  { title: "سیستم", items: [{ label: "ماژول‌ها", icon: Blocks }, { label: "فعالیت‌ها", icon: Activity }, { label: "تنظیمات", icon: Settings }] }
];

const metrics = [
  { label: "کاربران کل", value: "۲۴٬۸۹۲", change: "+۱۲٫۸٪", positive: true, icon: Users, tone: "violet", detail: "نسبت به ماه گذشته" },
  { label: "درآمد ماه", value: "۸۴۶٫۲", unit: "میلیون تومان", change: "+۸٫۲٪", positive: true, icon: Wallet, tone: "green", detail: "نسبت به ماه گذشته" },
  { label: "سفارش‌های فعال", value: "۱٬۴۲۹", change: "+۴٫۶٪", positive: true, icon: ShoppingBag, tone: "blue", detail: "نسبت به ماه گذشته" },
  { label: "درخواست‌های باز", value: "۳۸", change: "−۲٫۴٪", positive: false, icon: LifeBuoy, tone: "orange", detail: "نسبت به ماه گذشته" }
];

const bars = [38, 55, 44, 68, 51, 76, 62, 48, 82, 59, 72, 91];
const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const activities = [
  { initials: "م‌ا", name: "محمد احمدی", action: "ثبت‌نام کاربر جدید", time: "۲ دقیقه پیش", color: "lavender", status: "تکمیل شد" },
  { initials: "س‌م", name: "سارا محمدی", action: "ثبت سفارش #۱۲۸۴", time: "۱۸ دقیقه پیش", color: "mint", status: "در انتظار" },
  { initials: "ع‌ک", name: "علی کریمی", action: "به‌روزرسانی اطلاعات حساب", time: "۴۵ دقیقه پیش", color: "peach", status: "تکمیل شد" },
  { initials: "ن‌ر", name: "نگار رضایی", action: "ارسال درخواست پشتیبانی", time: "۱ ساعت پیش", color: "sky", status: "در حال بررسی" }
];

export default function DashboardPage() {
  const [active, setActive] = useState("داشبورد");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [period, setPeriod] = useState("۱۲ ماه اخیر");
  const [search, setSearch] = useState("");

  return (
    <main className="app-shell">
      {sidebarOpen && <button className="mobile-backdrop" aria-label="بستن منو" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={21} /></div>
          <div><strong>نُوا<span>پنل</span></strong><small>مرکز مدیریت هوشمند</small></div>
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="بستن"><X size={18}/></button>
        </div>
        <div className="workspace-switch">
          <div className="workspace-avatar">N</div>
          <div className="workspace-copy"><strong>فضای کاری اصلی</strong><small>پلن سازمانی</small></div>
          <ChevronDown size={16} className="muted-icon"/>
        </div>
        <nav className="navigation">
          {navGroups.map(group => <section className="nav-group" key={group.title}>
            <p className="nav-heading">{group.title}</p>
            {group.items.map(item => {
              const Icon = item.icon;
              return <button key={item.label} onClick={() => { setActive(item.label); setSidebarOpen(false); }} className={`nav-link ${active === item.label ? "active" : ""}`}>
                <Icon size={18}/><span>{item.label}</span>{item.label === "کاربران" && <em>۱۲</em>}
              </button>;
            })}
          </section>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={18}/></div><strong>به راهنمایی نیاز دارید؟</strong><p>از مرکز راهنما پاسخ سؤالاتتان را پیدا کنید.</p><button>مشاهده راهنما <ArrowDownLeft size={14}/></button></div>
          <div className="profile-row"><div className="profile-avatar">A</div><div className="profile-copy"><strong>مدیر سیستم</strong><small>admin@example.com</small></div><MoreHorizontal size={19}/></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-right">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="بازکردن منو"><Menu size={20}/></button>
            <div className="breadcrumb"><span>مرکز مدیریت</span><span className="crumb-slash">/</span><strong>{active}</strong></div>
          </div>
          <div className="topbar-left">
            <label className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجو در پنل..." /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" aria-label="اعلان‌ها"><Bell size={19}/><i/></button>
            <div className="top-divider"/>
            <div className="top-user"><div className="profile-avatar small">A</div><ChevronDown size={15}/></div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div><div className="eyebrow"><span className="live-dot"/> سیستم در وضعیت عادی</div><h1>سلام، خوش آمدید 👋</h1><p>در اینجا می‌توانید نمای کلی عملکرد کسب‌وکار خود را بررسی کنید.</p></div>
            <div className="welcome-actions"><button className="button button-light"><Download size={16}/> خروجی گزارش</button><button className="button button-primary"><Zap size={16}/> عملیات جدید</button></div>
          </div>

          <div className="section-title-row"><div><h2>نمای کلی عملکرد</h2><p>خلاصه‌ای از وضعیت سیستم در یک نگاه</p></div><button className="period-select" onClick={() => setPeriod(period === "۱۲ ماه اخیر" ? "۳۰ روز اخیر" : "۱۲ ماه اخیر")}>{period}<ChevronDown size={15}/></button></div>

          <div className="metrics-grid">
            {metrics.map((metric, i) => { const Icon = metric.icon; return <article className="metric-card" key={metric.label}>
              <div className="metric-top"><div className={`metric-icon ${metric.tone}`}><Icon size={19}/></div><button className="more-button" aria-label="گزینه‌ها"><MoreHorizontal size={19}/></button></div>
              <p className="metric-label">{metric.label}</p><div className="metric-value">{metric.value}{metric.unit && <small>{metric.unit}</small>}</div>
              <div className="metric-foot"><span className={metric.positive ? "trend-up" : "trend-down"}>{metric.positive ? <ArrowUpLeft size={14}/> : <ArrowDownLeft size={14}/>} {metric.change}</span><span>{metric.detail}</span></div>
            </article>; })}
          </div>

          <div className="dashboard-grid">
            <article className="panel revenue-panel">
              <div className="panel-heading"><div><h3>روند درآمد</h3><p>بررسی تغییرات درآمد در طول سال</p></div><button className="more-button" aria-label="گزینه‌ها"><MoreHorizontal size={20}/></button></div>
              <div className="chart-summary"><strong>۸۴۶٬۲۰۰٬۰۰۰ <small>تومان</small></strong><span className="trend-up"><ArrowUpLeft size={14}/> ۸٫۲٪</span></div>
              <div className="chart-area"><div className="chart-guides"><span>۱۰۰۰</span><span>۷۵۰</span><span>۵۰۰</span><span>۲۵۰</span><span>۰</span></div><div className="bar-chart">{bars.map((height, i) => <div className="bar-column" key={months[i]}><div className="bar-track"><div className={`bar-fill ${i === 11 ? "bar-highlight" : ""}`} style={{height: `${height}%`}}/></div><span>{months[i]}</span></div>)}</div></div>
              <div className="chart-legend"><span><i className="legend-dot violet-dot"/> درآمد امسال</span><span><i className="legend-dot pale-dot"/> هدف درآمد</span></div>
            </article>

            <article className="panel distribution-panel">
              <div className="panel-heading"><div><h3>ترکیب کاربران</h3><p>توزیع کاربران بر اساس نوع حساب</p></div><button className="more-button" aria-label="گزینه‌ها"><MoreHorizontal size={20}/></button></div>
              <div className="donut-wrap"><div className="donut"><div className="donut-center"><strong>۲۴٫۸K</strong><small>کاربر کل</small></div></div></div>
              <div className="legend-list"><div><span><i className="legend-dot violet-dot"/> کاربران فعال</span><strong>۶۸٪</strong></div><div><span><i className="legend-dot blue-dot"/> کاربران عادی</span><strong>۲۲٪</strong></div><div><span><i className="legend-dot orange-dot"/> غیرفعال</span><strong>۱۰٪</strong></div></div>
            </article>
          </div>

          <div className="lower-grid">
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h3>فعالیت‌های اخیر</h3><p>آخرین رویدادهای ثبت‌شده در سیستم</p></div><button className="text-button">مشاهده همه <ArrowDownLeft size={14}/></button></div>
              <div className="table-wrap"><table><thead><tr><th>کاربر</th><th>شرح فعالیت</th><th>زمان</th><th>وضعیت</th></tr></thead><tbody>{activities.map(item => <tr key={item.name}><td><div className="person-cell"><div className={`person-avatar ${item.color}`}>{item.initials}</div><strong>{item.name}</strong></div></td><td>{item.action}</td><td className="time-cell">{item.time}</td><td><span className={`status-pill ${item.status === "تکمیل شد" ? "status-done" : item.status === "در انتظار" ? "status-wait" : "status-progress"}`}>{item.status}</span></td></tr>)}</tbody></table></div>
            </article>
            <article className="panel system-panel">
              <div className="panel-heading"><div><h3>سلامت سیستم</h3><p>وضعیت سرویس‌های اصلی</p></div><span className="healthy-label"><i/> پایدار</span></div>
              <div className="health-item"><div><span className="health-indicator"/> API Gateway</div><strong>۹۹٫۹٪</strong></div>
              <div className="health-item"><div><span className="health-indicator"/> پایگاه داده</div><strong>۹۹٫۸٪</strong></div>
              <div className="health-item"><div><span className="health-indicator"/> سرویس احراز هویت</div><strong>۱۰۰٪</strong></div>
              <div className="health-item"><div><span className="health-indicator warning"/> صف پردازش</div><strong>۹۸٫۲٪</strong></div>
              <div className="system-footer"><span>آخرین بررسی: همین لحظه</span><Activity size={15}/></div>
            </article>
          </div>
          <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>نسخه ۰.۱.۰ <i/> ساخته‌شده برای مدیریت هوشمند</span></footer>
        </div>
      </section>
    </main>
  );
}