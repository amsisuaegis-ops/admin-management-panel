"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity, CalendarDays, Users, UserRoundCheck, CircleAlert, Database,
  GripVertical, Plus, X, RotateCcw, ChevronUp, ChevronDown, LayoutGrid,
  PanelsTopLeft, Check
} from "lucide-react";
import ActivityHub from "@/components/dashboard/activity-hub";

type DashboardMetrics = {
  students: number | null;
  activeStudents: number | null;
  terms: number | null;
  activeTerms: number | null;
  classes: number | null;
  upcomingSessions: number | null;
  activePrograms: number | null;
  exercises: number | null;
};

type WidgetId = "metrics" | "activity" | "health" | "pending";
type WidgetDefinition = { id: WidgetId; title: string; description: string };

const STORAGE_KEY = "nova-dashboard-layout-v1";
const DEFAULT_WIDGETS: WidgetId[] = ["metrics", "activity", "health", "pending"];
const WIDGETS: WidgetDefinition[] = [
  { id: "metrics", title: "شاخص‌های کلیدی", description: "آمار هنرجویان و ترم‌ها" },
  { id: "activity", title: "مرکز فرمان پنل", description: "دسترسی سریع به همه بخش‌ها" },
  { id: "health", title: "وضعیت داده‌ها", description: "وضعیت اتصال ماژول‌ها" },
  { id: "pending", title: "بخش‌های در انتظار تکمیل", description: "ماژول‌های فاقد داده عملیاتی" }
];

function formatCount(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("fa-IR").format(value);
}

export default function DashboardCustomizer({ metrics }: { metrics: DashboardMetrics }) {
  const [widgets, setWidgets] = useState<WidgetId[]>(DEFAULT_WIDGETS);
  const preferencesLoaded = useRef(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [dragged, setDragged] = useState<WidgetId | null>(null);
  const hasDataError = Object.values(metrics).some((value) => value === null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter((id): id is WidgetId =>
              WIDGETS.some((widget) => widget.id === id)
            );
            setWidgets([...new Set(valid)]);
          }
        }
      } catch {
        // Keep the default dashboard when saved preferences are unavailable.
      }
      preferencesLoaded.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!preferencesLoaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets));
    } catch {
      // The dashboard remains usable when browser storage is disabled.
    }
  }, [widgets]);

  function moveWidget(id: WidgetId, target: WidgetId) {
    setWidgets((current) => {
      const from = current.indexOf(id);
      const to = current.indexOf(target);
      if (from < 0 || to < 0 || from === to) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, id);
      return next;
    });
  }

  function shiftWidget(id: WidgetId, direction: -1 | 1) {
    setWidgets((current) => {
      const index = current.indexOf(id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function renderWidget(id: WidgetId) {
    if (id === "metrics") {
      const cards = [
        { label: "کل هنرجویان", value: metrics.students, icon: Users, tone: "violet", detail: "تعداد پرونده‌های ثبت‌شده" },
        { label: "هنرجویان فعال", value: metrics.activeStudents, icon: UserRoundCheck, tone: "green", detail: "دارای وضعیت فعال" },
        { label: "کل ترم‌ها", value: metrics.terms, icon: CalendarDays, tone: "blue", detail: "شامل تمام وضعیت‌ها" },
        { label: "ترم‌های فعال", value: metrics.activeTerms, icon: Activity, tone: "orange", detail: "ترم‌های در حال برگزاری" },
        { label: "کلاس‌های فعال", value: metrics.classes, icon: CalendarDays, tone: "green", detail: "کلاس‌های قابل برگزاری" },
        { label: "جلسات پیش‌رو", value: metrics.upcomingSessions, icon: Activity, tone: "blue", detail: "جلسات زمان‌بندی‌شده آینده" },
        { label: "برنامه‌های تمرینی فعال", value: metrics.activePrograms, icon: UserRoundCheck, tone: "violet", detail: "برنامه‌های منتشرشده" },
        { label: "تمرین‌های تعریف‌شده", value: metrics.exercises, icon: Users, tone: "orange", detail: "تمرین‌های ثبت‌شده در برنامه‌ها" }
      ];
      return (
        <section className="metrics-grid dashboard-widget-content" aria-label="شاخص‌های کلیدی">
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
      );
    }

    if (id === "activity") return <div className="dashboard-widget-content"><ActivityHub /></div>;

    if (id === "health") {
      return (
        <section className="panel system-panel dashboard-widget-content">
          <div className="panel-heading">
            <div><h3>وضعیت داده‌ها</h3><p>وضعیت ماژول‌های متصل به داشبورد</p></div>
            <Database size={18} />
          </div>
          {[
            { label: "هنرجویان", value: metrics.students },
            { label: "ترم‌ها", value: metrics.terms },
            { label: "کلاس‌ها", value: metrics.classes },
            { label: "جلسات پیش‌رو", value: metrics.upcomingSessions },
            { label: "برنامه‌های تمرینی", value: metrics.activePrograms },
            { label: "تمرین‌های تعریف‌شده", value: metrics.exercises }
          ].map((item) => <div className="health-item" key={item.label}>
            <div><span className={`health-indicator ${item.value === null ? "warning" : ""}`} /> {item.label}</div>
            <strong>{item.value === null ? "خطای دریافت" : "داده دریافت شد"}</strong>
          </div>)}
          <div className="system-footer"><span>وضعیت هر شاخص از نتیجه واقعی پایگاه داده تعیین می‌شود.</span></div>
        </section>
      );
    }

    return (
      <section className="panel system-panel dashboard-widget-content">
        <div className="panel-heading">
          <div><h3>بخش‌های در انتظار تکمیل</h3><p>این موارد هنوز منبع داده عملیاتی ندارند.</p></div>
          <CircleAlert size={18} />
        </div>
        {[
          ["امور مالی و پرداخت", "دفتر مالی، تراکنش‌ها و تطبیق پرداخت"],
          ["تعرفه‌ها و شهریه", "مدل قیمت‌گذاری و سوابق تغییر تعرفه"],
          ["درخواست‌های ثبت‌نام", "جدول درخواست و گردش‌کار بررسی"],
          ["سفارش‌ها", "مدل سفارش و وضعیت پردازش"],
          ["پروژه‌ها", "ساختار پروژه و چرخه پیشرفت"],
          ["تبلیغات و بنرها", "مدل محتوا و زمان‌بندی نمایش"],
          ["یادآوری‌ها", "زمان‌بندی و کانال ارسال پیام"],
          ["تلگرام", "اتصال امن ربات و وب‌هوک"],
          ["مدیریت ماژول‌ها", "قواعد فعال‌سازی و دسترسی قابلیت‌ها"]
        ].map(([title, detail]) => <div className="health-item" key={title}>
          <div>{title}</div><strong>{detail}</strong>
        </div>)}
        <div className="system-footer"><span>این بخش‌ها تا زمان تکمیل مدل داده و گردش‌کار، عملیاتی محسوب نمی‌شوند.</span></div>
      </section>
    );
  }

  return (
    <div className="content dashboard-content dashboard-customizer">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="live-dot" /> نمای زنده اطلاعات مجموعه</div>
          <h1>داشبورد مدیریتی</h1>
          <p>چیدمان و ابزارهای داشبورد را مطابق نیازت مدیریت کن.</p>
        </div>
        <div className="welcome-actions">
          <button className={`button ${editorOpen ? "button-primary" : "button-light"}`} type="button" onClick={() => setEditorOpen((open) => !open)} aria-expanded={editorOpen}>
            <LayoutGrid size={15} /> {editorOpen ? "بستن ویرایشگر" : "شخصی‌سازی داشبورد"}
          </button>
        </div>
      </section>

      {hasDataError && (
        <section className="panel system-panel dashboard-data-warning" role="alert">
          <div className="panel-heading">
            <div><h3>بخشی از آمار در دسترس نیست</h3><p>برای نمایش آمار کامل، اتصال پایگاه داده و مجوز خواندن بررسی شود.</p></div>
            <CircleAlert size={20} />
          </div>
          <p>مقدار «—» یعنی دریافت آن شاخص با خطا مواجه شده است؛ عدد جایگزین یا تخمینی نمایش داده نمی‌شود.</p>
        </section>
      )}

      {editorOpen && (
        <section className="dashboard-editor" aria-label="ویرایش چیدمان داشبورد">
          <div className="dashboard-editor-heading">
            <div><strong><PanelsTopLeft size={17} /> سازنده داشبورد</strong><p>ابزارها را اضافه یا حذف کن و ترتیب نمایش را تغییر بده.</p></div>
            <button type="button" className="dashboard-reset-button" onClick={() => setWidgets(DEFAULT_WIDGETS)}><RotateCcw size={14} /> بازنشانی چیدمان</button>
          </div>
          <div className="dashboard-editor-grid">
            {WIDGETS.map((widget) => {
              const added = widgets.includes(widget.id);
              return (
                <div className={`dashboard-editor-item ${added ? "is-added" : ""}`} key={widget.id}>
                  <div><strong>{widget.title}</strong><small>{widget.description}</small></div>
                  <button type="button" onClick={() => setWidgets((current) => added ? current.filter((id) => id !== widget.id) : [...current, widget.id])} aria-label={added ? `حذف ${widget.title}` : `افزودن ${widget.title}`}>
                    {added ? <><Check size={14} /> اضافه‌شده</> : <><Plus size={14} /> افزودن</>}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="dashboard-editor-note">چیدمان در همین مرورگر ذخیره می‌شود. ذخیره‌سازی ابری و همگام‌سازی بین دستگاه‌ها در مرحله اتصال تنظیمات کاربر اضافه خواهد شد.</p>
        </section>
      )}

      <div className="dashboard-widgets-heading">
        <div><h2>نمای کلی مجموعه</h2><p>{widgets.length.toLocaleString("fa-IR")} ابزار فعال</p></div>
        <span><GripVertical size={14} /> برای جابه‌جایی، کارت را بکش یا از فلش‌ها استفاده کن</span>
      </div>

      <div className="dashboard-widget-stack">
        {widgets.map((id, index) => {
          const definition = WIDGETS.find((item) => item.id === id);
          if (!definition) return null;
          return (
            <section
              className={`dashboard-widget-shell ${dragged === id ? "is-dragging" : ""}`}
              key={id}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const source = event.dataTransfer.getData("text/plain") as WidgetId;
                if (source && source !== id) moveWidget(source, id);
                setDragged(null);
              }}
            >
              <div className="dashboard-widget-toolbar" draggable onDragStart={(event) => { setDragged(id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", id); }} onDragEnd={() => setDragged(null)}>
                <div className="dashboard-widget-name"><GripVertical size={17} /><strong>{definition.title}</strong></div>
                <div className="dashboard-widget-actions">
                  <button type="button" onClick={() => shiftWidget(id, -1)} disabled={index === 0} aria-label={`انتقال ${definition.title} به بالا`}><ChevronUp size={15} /></button>
                  <button type="button" onClick={() => shiftWidget(id, 1)} disabled={index === widgets.length - 1} aria-label={`انتقال ${definition.title} به پایین`}><ChevronDown size={15} /></button>
                  <button type="button" onClick={() => setWidgets((current) => current.filter((item) => item !== id))} aria-label={`حذف ${definition.title} از داشبورد`}><X size={15} /></button>
                </div>
              </div>
              {renderWidget(id)}
            </section>
          );
        })}
      </div>

      {widgets.length === 0 && (
        <div className="dashboard-empty">
          <LayoutGrid size={27} />
          <strong>داشبورد خالی است</strong>
          <p>از بخش شخصی‌سازی، ابزارهای موردنیازت را اضافه کن.</p>
          <button type="button" className="button button-primary" onClick={() => setEditorOpen(true)}><Plus size={15} /> افزودن ابزار</button>
        </div>
      )}

      <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>نسخه ۰.۱.۰ <i /> مدیریت یکپارچه مجموعه</span></footer>
    </div>
  );
}
