"use client";

import { useState } from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { ArrowDownLeft, Bell, ChevronDown, CircleHelp, Command, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X, Monitor, Check } from "lucide-react";
import { IconSparkles, IconBellRinging, IconLayoutDashboard } from "@tabler/icons-react";
import SignOutButton from "@/components/auth/sign-out-button";
import { navGroups } from "@/lib/dashboard-data";

const routeByLabel: Record<string, string> = {
  "داشبورد": "/", "هنرجویان": "/students", "ترم‌ها": "/terms", "کلاس‌ها و جلسات": "/classes",
  "سبک‌های ورزشی": "/sports", "تعرفه‌ها و شهریه": "/pricing", "درخواست‌های ثبت‌نام": "/enrollment-requests",
  "تمرین‌ها": "/exercises", "اعلان‌ها": "/announcements", "یادآوری‌ها": "/reminders",
  "تبلیغات و بنرها": "/banners", "تلگرام": "/telegram", "امور مالی": "/finance", "گزارش‌ها": "/reports",
  "تنظیمات سایت": "/settings", "کاربران": "/users", "نقش‌ها و دسترسی‌ها": "/roles",
  "پروژه‌ها": "/projects", "سفارش‌ها": "/orders", "تحلیل و گزارش‌ها": "/reports",
  "ماژول‌ها": "/modules", "فعالیت‌ها": "/activity", "تنظیمات": "/settings"
};

export default function AdminShell({ children, activeSection }: { children: React.ReactNode; activeSection: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { theme, setTheme } = useTheme();

  function changeTheme(nextTheme: "light" | "dark" | "system") {
    setTheme(nextTheme);
    toast.success(nextTheme === "light" ? "پوسته روشن فعال شد" : nextTheme === "dark" ? "پوسته تیره فعال شد" : "پوسته سیستم فعال شد");
  }

  return (
    <main className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {sidebarOpen && <button className="mobile-backdrop" aria-label="بستن منو" onClick={() => setSidebarOpen(false)} />}
      <motion.aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`} animate={{ width: sidebarCollapsed ? 82 : 258 }} transition={{ duration: 0.22, ease: "easeInOut" }}>
        <div className="brand">
          <div className="brand-mark"><IconSparkles size={22} stroke={1.8}/></div>
          {!sidebarCollapsed && <div><strong>نُوا<span>پنل</span></strong><small>مرکز مدیریت هوشمند</small></div>}
          <button className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="بستن"><X size={18}/></button>
        </div>
        <div className="workspace-switch" title="فضای کاری اصلی">
          <div className="workspace-avatar">N</div>
          {!sidebarCollapsed && <><div className="workspace-copy"><strong>فضای کاری اصلی</strong><small>پلن سازمانی</small></div><ChevronDown size={16} className="muted-icon"/></>}
        </div>
        <nav className="navigation" aria-label="منوی اصلی">
          {navGroups.map(group => <section className="nav-group" key={group.title}>
            {!sidebarCollapsed && <p className="nav-heading">{group.title}</p>}
            {group.items.map(item => {
              const Icon = item.icon;
              const href = routeByLabel[item.label] ?? "/";
              return <Link key={item.label} href={href} onClick={() => setSidebarOpen(false)} className={`nav-link ${activeSection === item.label ? "active" : ""}`} title={item.label} aria-current={activeSection === item.label ? "page" : undefined}>
                <Icon size={18}/>{!sidebarCollapsed && <span>{item.label}</span>}
              </Link>;
            })}
          </section>)}
        </nav>
        <div className="sidebar-bottom">
          {!sidebarCollapsed && <div className="help-card"><div className="help-icon"><CircleHelp size={18}/></div><strong>به راهنمایی نیاز دارید؟</strong><p>از مرکز راهنما پاسخ سؤالاتتان را پیدا کنید.</p><button type="button" disabled>مشاهده راهنما <ArrowDownLeft size={14}/></button></div>}
          <div className="profile-row"><div className="profile-avatar">N</div>{!sidebarCollapsed && <><div className="profile-copy"><strong>حساب واردشده</strong><small>دسترسی کنترل‌شده</small></div><SignOutButton/></>}</div>
        </div>
      </motion.aside>
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-right">
            <button className="icon-button desktop-sidebar-toggle" type="button" onClick={() => setSidebarCollapsed(current => !current)} aria-label={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"}>{sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="بازکردن منو"><Menu size={20}/></button>
            <div className="breadcrumb"><span>مرکز مدیریت</span><span className="crumb-slash">/</span><strong>{activeSection}</strong></div>
          </div>
          <div className="topbar-left">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild><button className="icon-button theme-toggle" type="button" aria-label="انتخاب پوسته" title="پوسته"><Sun size={18}/></button></DropdownMenu.Trigger>
              <DropdownMenu.Portal><DropdownMenu.Content className="floating-menu" sideOffset={8} align="end">
                <DropdownMenu.Label className="floating-label">ظاهر پنل</DropdownMenu.Label>
                <DropdownMenu.Item className="floating-item" onSelect={() => changeTheme("light")}><Sun size={16}/> روشن {theme === "light" && <Check size={14}/>}</DropdownMenu.Item>
                <DropdownMenu.Item className="floating-item" onSelect={() => changeTheme("dark")}><Moon size={16}/> تیره {theme === "dark" && <Check size={14}/>}</DropdownMenu.Item>
                <DropdownMenu.Item className="floating-item" onSelect={() => changeTheme("system")}><Monitor size={16}/> مطابق سیستم {theme === "system" && <Check size={14}/>}</DropdownMenu.Item>
              </DropdownMenu.Content></DropdownMenu.Portal>
            </DropdownMenu.Root>
            <div className="search-box" aria-label="جستجوی سراسری در نسخه بعدی"><span>جستجوی سراسری به‌زودی</span></div>
            <Popover.Root>
              <Popover.Trigger asChild><button className="icon-button notification-button" aria-label="اعلان‌ها"><Bell size={19}/><i/></button></Popover.Trigger>
              <Popover.Portal><Popover.Content className="floating-popover" sideOffset={10} align="end">
                <div className="popover-heading"><strong><IconBellRinging size={17}/> اعلان‌ها</strong><span>مرکز اعلان</span></div>
                <div className="popover-empty"><span><IconBellRinging size={22}/></span><strong>اعلان تازه‌ای ندارید</strong><small>رویدادهای مهم مجموعه در این بخش نمایش داده می‌شوند.</small></div>
              </Popover.Content></Popover.Portal>
            </Popover.Root>
            <div className="top-divider"/>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild><button className="top-user profile-trigger" type="button" aria-label="منوی حساب"><div className="profile-avatar small">N</div><ChevronDown size={15}/></button></DropdownMenu.Trigger>
              <DropdownMenu.Portal><DropdownMenu.Content className="floating-menu" sideOffset={8} align="end">
                <DropdownMenu.Label className="floating-label">حساب کاربری</DropdownMenu.Label>
                <DropdownMenu.Item className="floating-item" disabled>حساب واردشده</DropdownMenu.Item>
                <DropdownMenu.Separator className="floating-separator"/>
                <div className="floating-signout"><SignOutButton/></div>
              </DropdownMenu.Content></DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
