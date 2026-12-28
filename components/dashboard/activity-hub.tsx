"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  GraduationCap,
  Dumbbell,
  Wallet,
  MessagesSquare,
  ShieldCheck,
  Workflow,
  Settings,
  Check,
  Grid2X2,
  List,
  Search,
  SlidersHorizontal,
  Sparkles,
  X
} from "lucide-react";
import Link from "next/link";
import { navGroups } from "@/lib/dashboard-data";

const categoryIcons: Record<string, typeof GraduationCap> = {
  "مدیریت آموزشی": GraduationCap,
  "ورزش و تمرین": Dumbbell,
  "ثبت‌نام و مالی": Wallet,
  "ارتباطات و محتوا": MessagesSquare,
  "کاربران و دسترسی‌ها": ShieldCheck,
  "ابزارها و گردش‌کار": Workflow,
  "مدیریت سامانه": Settings
};

const routeByLabel: Record<string, string> = {
  "داشبورد": "/",
  "هنرجویان": "/students",
  "ترم‌ها": "/terms",
  "کلاس‌ها و جلسات": "/classes",
  "مدیریت یادگیری": "/learning-paths",
  "سبک‌های ورزشی": "/sports",
  "تمرین‌ها": "/exercises",
  "درخواست‌های ثبت‌نام": "/enrollment-requests",
  "تعرفه‌ها و شهریه": "/pricing",
  "امور مالی": "/finance",
  "اعلان‌ها": "/announcements",
  "یادآوری‌ها": "/reminders",
  "تبلیغات و بنرها": "/banners",
  "تلگرام": "/telegram",
  "سفارش‌ها": "/orders",
  "گزارش‌ها": "/reports",
  "تنظیمات سایت": "/settings",
  "تنظیمات": "/settings",
  "کاربران": "/users",
  "نقش‌ها و دسترسی‌ها": "/roles",
  "پروژه‌ها": "/projects",
  "ماژول‌ها": "/modules",
  "فعالیت‌ها": "/activity"
};

export default function ActivityHub() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("همه");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [compact, setCompact] = useState(false);

  const categories = useMemo(
    () => navGroups.filter((group) => group.title !== "نمای کلی"),
    []
  );

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return categories
      .filter((group) => activeCategory === "همه" || group.title === activeCategory)
      .map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          !normalized || item.label.toLocaleLowerCase("fa").includes(normalized)
        )
      }))
      .filter((group) => group.items.length > 0);
  }, [activeCategory, categories, query]);

  const totalItems = filteredGroups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <section className="activity-directory" aria-label="دسترسی سریع به بخش‌های پنل">
      <div className="activity-hub-heading">
        <div className="activity-hub-title">
          <span className="activity-hub-spark"><Sparkles size={16} /></span>
          <div>
            <h2>مرکز فرمان پنل</h2>
            <p>همه ابزارها، یک‌جا و آماده دسترسی</p>
          </div>
          <span className="activity-hub-total"><span className="activity-total-dot" />{totalItems.toLocaleString("fa-IR")} بخش</span>
        </div>
        <div className="activity-hub-controls">
          <label className="activity-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجوی بخش‌ها..."
              aria-label="جستجوی بخش‌ها"
            />
            {query ? (
              <button type="button" className="activity-clear-search" onClick={() => setQuery("")} aria-label="پاک کردن جستجو">
                <X size={13} />
              </button>
            ) : null}
          </label>
          <div className="activity-view-switch" role="group" aria-label="نحوه نمایش بخش‌ها">
            <button type="button" className={view === "grid" ? "is-active" : ""} onClick={() => setView("grid")} aria-pressed={view === "grid"} title="نمای کارت‌ها">
              <Grid2X2 size={15} /><span>کارت</span>
            </button>
            <button type="button" className={view === "list" ? "is-active" : ""} onClick={() => setView("list")} aria-pressed={view === "list"} title="نمای فهرست">
              <List size={15} /><span>فهرست</span>
            </button>
          </div>
          <label className="activity-compact-toggle">
            <input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} />
            <span className="activity-switch-track"><span /></span>
            <span>فشرده</span>
          </label>
        </div>
      </div>

      <div className="activity-filter-row" aria-label="فیلتر دسته‌بندی">
        <span className="activity-filter-caption"><SlidersHorizontal size={13} /><span>دسته‌بندی</span></span>
        <button type="button" className={activeCategory === "همه" ? "activity-filter-chip is-active" : "activity-filter-chip"} onClick={() => setActiveCategory("همه")}>
          همه بخش‌ها <span>{categories.reduce((sum, group) => sum + group.items.length, 0).toLocaleString("fa-IR")}</span>
        </button>
        {categories.map((group) => (
          <button
            type="button"
            key={group.title}
            className={activeCategory === group.title ? "activity-filter-chip is-active" : "activity-filter-chip"}
            onClick={() => setActiveCategory(group.title)}
          >
            {group.title}
          </button>
        ))}
      </div>

      {filteredGroups.length ? (
        <div className={`activity-category-grid ${view === "list" ? "is-list-view" : ""} ${compact ? "is-compact-view" : ""}`}>
          {filteredGroups.map((group) => {
            const GroupIcon = categoryIcons[group.title] ?? group.items[0]?.icon;
            return (
              <section className="activity-category" key={group.title}>
                <div className="activity-category-heading">
                  <span className="activity-category-icon">{GroupIcon ? <GroupIcon size={16} /> : null}</span>
                  <h3>{group.title}</h3>
                  <span className="activity-category-count"><span className="activity-count-dot" />{group.items.length.toLocaleString("fa-IR")} مورد</span>
                </div>
                <div className="activity-card-grid">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link className="activity-card" href={routeByLabel[item.label] ?? "/"} key={item.label}>
                        <span className="activity-card-icon"><Icon size={16} /></span>
                        <span className="activity-card-copy"><strong>{item.label}</strong><small>ورود به بخش</small></span>
                        <span className="activity-card-action">ورود<ChevronLeft className="activity-card-arrow" size={13} /></span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="activity-empty-state">
          <span><Search size={20} /></span>
          <strong>بخشی پیدا نشد</strong>
          <p>عبارت جستجو یا دسته‌بندی انتخاب‌شده را تغییر بده.</p>
          <button type="button" onClick={() => { setQuery(""); setActiveCategory("همه"); }}>
            <Check size={14} /> نمایش همه بخش‌ها
          </button>
        </div>
      )}
    </section>
  );
}
