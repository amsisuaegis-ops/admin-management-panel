"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, Bell, ChevronDown, CircleHelp, Command, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";
import { navGroups } from "@/lib/dashboard-data";

const routeByLabel: Record<string, string> = {
  "داشبورد": "/",
  "هنرجویان": "/students",
  "ترم‌ها": "/terms",
  "کلاس‌ها و جلسات": "/classes",
  "سبک‌های ورزشی": "/sports",
  "تعرفه‌ها و شهریه": "/pricing",
  "درخواست‌های ثبت‌نام": "/enrollment-requests",
  "تمرین‌ها": "/exercises",
  "اعلان‌ها": "/announcements",
  "یادآوری‌ها": "/reminders",
  "تبلیغات و بنرها": "/banners",
  "تلگرام": "/telegram",
  "امور مالی": "/finance",
  "گزارش‌ها": "/reports",
  "تنظیمات سایت": "/settings",
  "کاربران": "/users",
  "نقش‌ها و دسترسی‌ها": "/roles",
  "پروژه‌ها": "/projects",
  "سفارش‌ها": "/orders",
  "تحلیل و گزارش‌ها": "/reports",
  "ماژول‌ها": "/modules",
  "فعالیت‌ها": "/activity",
  "تنظیمات": "/settings"
};

export default function AdminShell({ children, activeSection }: { children: React.ReactNode; activeSection: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    document.body.dataset.theme = darkMode ? "dark" : "light";
  }, [darkMode]);

  return (
    <main className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {sidebarOpen && <button className="mobile-backdrop" aria-label="بستن منو" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={21} /></div>
          <div><strong>نُوا<span>پنل</span></strong><small>مرکز مدیریت هوشمند</small></div>
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="بستن"><X size={18}/></button>
        </div>
        <div className="workspace-switch"><div className="workspace-avatar">N</div><div className="workspace-copy"><strong>فضای کاری اصلی</strong><small>پلن سازمانی</small></div><ChevronDown size={16} className="muted-icon"/></div>
        <nav className="navigation" aria-label="منوی اصلی">
          {navGroups.map(group => <section className="nav-group" key={group.title}>
            <p className="nav-heading">{group.title}</p>
            {group.items.map(item => {
              const Icon = item.icon;
              const href = routeByLabel[item.label] ?? "/";
              return <Link key={item.label} href={href} onClick={() => setSidebarOpen(false)} className={`nav-link ${activeSection === item.label ? "active" : ""}`} title={item.label} aria-current={activeSection === item.label ? "page" : undefined}>
                <Icon size={18}/><span>{item.label}</span>
              </Link>;
            })}
          </section>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={18}/></div><strong>به راهنمایی نیاز دارید؟</strong><p>از مرکز راهنما پاسخ سؤالاتتان را پیدا کنید.</p><button type="button" disabled>مشاهده راهنما <ArrowDownLeft size={14}/></button></div>
          <div className="profile-row"><div className="profile-avatar">N</div><div className="profile-copy"><strong>حساب واردشده</strong><small>دسترسی کنترل‌شده</small></div><SignOutButton/></div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-right">
            <button className="icon-button desktop-sidebar-toggle" type="button" onClick={() => setSidebarCollapsed((current) => !current)} aria-label={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"}>{sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="بازکردن منو"><Menu size={20}/></button>
            <div className="breadcrumb"><span>مرکز مدیریت</span><span className="crumb-slash">/</span><strong>{activeSection}</strong></div>
          </div>
          <div className="topbar-left">
            <button className="icon-button theme-toggle" type="button" onClick={() => setDarkMode((current) => !current)} aria-label={darkMode ? "فعال‌کردن پوسته روشن" : "فعال‌کردن پوسته تیره"} aria-pressed={darkMode} title={darkMode ? "پوسته روشن" : "پوسته تیره"}>
              {darkMode ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
            <div className="search-box" aria-label="جستجوی سراسری در نسخه بعدی"><span>جستجوی سراسری به‌زودی</span></div>
            <button className="icon-button notification-button" aria-label="اعلان‌ها" disabled><Bell size={19}/></button>
            <div className="top-divider"/><div className="top-user"><div className="profile-avatar small">A</div><ChevronDown size={15}/></div>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
