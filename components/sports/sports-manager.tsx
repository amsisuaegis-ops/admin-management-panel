"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, Pencil, Power, Save, X, AlertCircle, Swords, Activity, Sparkles } from "lucide-react";
import { saveSportStyle, setSportStyleActive } from "@/app/sports/actions";

type Style = { id: string; name: string; description: string | null; is_active: boolean; created_at: string };

const stylePresets = [
  { group: "قدرتی و مهارتی", icon: Activity, items: [["کلیستنیکس", "تمرینات وزن بدن، قدرت نسبی، تعادل و مهارت‌های پیشرفته"], ["بدنسازی", "تمرینات قدرتی و مقاومتی"], ["فیتنس", "آمادگی جسمانی و استقامت"], ["ژیمناستیک", "قدرت، انعطاف‌پذیری و تعادل"]] },
  { group: "ورزش‌های رزمی", icon: Swords, items: [["کاراته", "آموزش تکنیک‌ها و فرم‌های کاراته"], ["تکواندو", "تکنیک‌های پا، فرم و مبارزه"], ["بوکس", "مهارت‌های پایه و آمادگی بوکس"], ["کیک‌بوکسینگ", "ترکیب تکنیک‌های مشت و لگد"], ["جودو", "فنّون پرتاب و کنترل"], ["کشتی", "تکنیک‌های پایه کشتی"], ["MMA", "تمرینات ترکیبی هنرهای رزمی"]] },
  { group: "سایر رشته‌ها", icon: Sparkles, items: [["بدمینتون", "مهارت‌های تکنیکی و آمادگی ویژه"], ["یوگا", "تنفس، انعطاف و تعادل"], ["پیلاتس", "کنترل مرکزی بدن"], ["پارکور", "مهارت‌های جابه‌جایی و کنترل بدن"]] },
];

export default function SportsManager({ styles, loadError }: { styles: Style[]; loadError: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Style | null>(null);
  const [open, setOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveSportStyle(data);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setOpen(false); setEditing(null); setError(""); setMessage(result.success ?? "ذخیره شد."); router.refresh();
    });
  }

  function toggle(style: Style) {
    startTransition(async () => {
      const result = await setSportStyleActive(style.id, !style.is_active);
      if (result.error) setError(result.error);
      else { setMessage(result.success ?? "وضعیت تغییر کرد."); setError(""); router.refresh(); }
    });
  }

  return <div className="content students-content training-content">
    <div className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> مدیریت رشته‌ها و سبک‌ها</div><h1>سبک‌های ورزشی</h1><p>سبک‌های مجموعه را تعریف کنید تا در برنامه‌های تمرینی قابل انتخاب باشند.</p></div><button className="button button-primary" onClick={() => { setEditing(null); setError(""); setOpen(true); }}><Plus size={16}/> افزودن سبک</button></div>
    {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
    {(error || loadError) && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{error || loadError}</div>}
    <section className="sports-presets sports-presets-compact"><div className="sports-presets-heading"><div><span className="eyebrow"><Sparkles size={13}/> شروع سریع</span><h2>انتخاب از سبک‌های پیشنهادی</h2><p>فهرست سبک‌ها را در پنجره انتخاب باز کنید و با یک کلیک به مجموعه اضافه کنید.</p></div><span className="sports-presets-count">{styles.length.toLocaleString("fa-IR")} سبک ثبت‌شده</span></div><button type="button" className="sports-open-presets" onClick={() => setPresetsOpen(true)}><span className="sports-open-presets-icon"><Plus size={18}/></span><span><strong>مشاهده و انتخاب سبک‌ها</strong><small>۳ دسته‌بندی · {stylePresets.reduce((total, group) => total + group.items.length, 0).toLocaleString("fa-IR")} سبک پیشنهادی</small></span><span className="sports-open-presets-arrow">←</span></button></section><div className="sports-custom-divider"><span>سبک‌های ثبت‌شده مجموعه</span></div><div className="training-style-grid">
      {styles.map(style => <article className="panel training-style-card" key={style.id}>
        <div className="training-style-icon"><Dumbbell size={20}/></div>
        <div className="training-style-copy"><h3>{style.name}</h3><p>{style.description || "بدون توضیحات"}</p><span className={style.is_active ? "status-pill status-done" : "status-pill status-blocked"}>{style.is_active ? "فعال" : "غیرفعال"}</span></div>
        <div className="training-style-actions"><button className="student-edit-button" onClick={() => { setEditing(style); setError(""); setOpen(true); }}><Pencil size={14}/> ویرایش</button><button className="student-edit-button" disabled={pending} onClick={() => toggle(style)}><Power size={14}/>{style.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}</button></div>
      </article>)}
      {!styles.length && <div className="panel training-empty">هنوز سبکی ثبت نشده است. برای شروع، اولین سبک ورزشی را اضافه کنید.</div>}
    </div>
    {presetsOpen && <div className="student-modal-backdrop sports-presets-backdrop" style={{ background: "rgba(23,21,43,.10)", backdropFilter: "none", WebkitBackdropFilter: "none", padding: "12px 0" }} onMouseDown={(event) => { if (event.target === event.currentTarget) setPresetsOpen(false); }}><section className="sports-presets-dialog" style={{ width: "min(380px, 76vw)", maxWidth: "calc(100vw - 64px)", maxHeight: "48dvh", minHeight: 0, marginInline: "auto", display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: "13px" }} role="dialog" aria-modal="true" aria-labelledby="sports-presets-title"><header className="sports-presets-dialog-heading"><div><span className="eyebrow"><Sparkles size={13}/> کتابخانه سبک‌ها</span><h2 id="sports-presets-title">انتخاب از سبک‌های پیشنهادی</h2><p>با انتخاب هر سبک، آن را به فهرست مجموعه اضافه کنید.</p></div><button type="button" className="icon-button" onClick={() => setPresetsOpen(false)} aria-label="بستن پنجره"><X size={19}/></button></header><div className="sports-presets-dialog-scroll" style={{ flex: "1 1 auto", minHeight: 0, maxHeight: "none", overflowY: "scroll", overflowX: "hidden", scrollbarWidth: "thin", scrollbarColor: "#a99bd8 rgba(115,87,217,.08)", overscrollBehavior: "contain" }}>{stylePresets.map(group => <section className="sports-preset-group" key={group.group}><h3><group.icon size={17}/>{group.group}<span>{group.items.length.toLocaleString("fa-IR")} سبک</span></h3><div className="sports-preset-grid">{group.items.map(([name, description]) => { const exists = styles.some(style => style.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()); return <button type="button" className={"sports-preset-card" + (exists ? " is-added" : "")} key={name} disabled={exists || pending} onClick={() => { const data = new FormData(); data.set("name", name); data.set("description", description); startTransition(async () => { const result = await saveSportStyle(data); if (result.error) setError(result.error); else { setMessage(result.success ?? "سبک اضافه شد."); setError(""); router.refresh(); } }); }}><span className="sports-preset-mark">{exists ? "✓" : "+"}</span><strong>{name}</strong><small>{exists ? "به مجموعه اضافه شده" : description}</small></button>; })}</div></section>)}</div>{error && <div className="student-alert student-alert-error sports-presets-inline-error" role="alert"><AlertCircle size={15}/>{error}</div>}<footer className="sports-presets-dialog-footer"><span>{styles.length.toLocaleString("fa-IR")} سبک در مجموعه ثبت شده</span><button type="button" className="button button-secondary" onClick={() => setPresetsOpen(false)}>بستن</button></footer></section></div>}
    {open && <div className="student-modal-backdrop"><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="style-title">
      <div className="student-modal-heading"><div><span className="eyebrow">اطلاعات سبک</span><h2 id="style-title">{editing ? "ویرایش سبک ورزشی" : "افزودن سبک ورزشی"}</h2></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="بستن"><X size={18}/></button></div>
      <form onSubmit={submit}><input type="hidden" name="id" value={editing?.id ?? ""}/><div className="student-form-grid">
        <label>نام سبک ورزشی *<input name="name" required minLength={2} maxLength={100} defaultValue={editing?.name ?? ""} placeholder="مثلاً کاراته، تکواندو، ژیمناستیک"/></label>
        <label className="student-form-full">توضیحات<textarea name="description" rows={3} maxLength={1000} defaultValue={editing?.description ?? ""} placeholder="توضیح کوتاه درباره سبک..."/></label>
      </div>
      {error && <div className="student-alert student-alert-error">{error}</div>}
      <div className="student-modal-actions"><button className="button button-secondary" type="button" onClick={() => setOpen(false)}>انصراف</button><button className="button button-primary" disabled={pending}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره سبک"}</button></div></form>
    </section></div>}
  </div>;
}
