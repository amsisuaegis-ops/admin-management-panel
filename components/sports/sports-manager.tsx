"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, Pencil, Power, Save, X, AlertCircle } from "lucide-react";
import { saveSportStyle, setSportStyleActive } from "@/app/sports/actions";

type Style = { id: string; name: string; description: string | null; is_active: boolean; created_at: string };

export default function SportsManager({ styles, loadError }: { styles: Style[]; loadError: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Style | null>(null);
  const [open, setOpen] = useState(false);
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
    <div className="training-style-grid">
      {styles.map(style => <article className="panel training-style-card" key={style.id}>
        <div className="training-style-icon"><Dumbbell size={20}/></div>
        <div className="training-style-copy"><h3>{style.name}</h3><p>{style.description || "بدون توضیحات"}</p><span className={style.is_active ? "status-pill status-done" : "status-pill status-blocked"}>{style.is_active ? "فعال" : "غیرفعال"}</span></div>
        <div className="training-style-actions"><button className="student-edit-button" onClick={() => { setEditing(style); setError(""); setOpen(true); }}><Pencil size={14}/> ویرایش</button><button className="student-edit-button" disabled={pending} onClick={() => toggle(style)}><Power size={14}/>{style.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}</button></div>
      </article>)}
      {!styles.length && <div className="panel training-empty">هنوز سبکی ثبت نشده است. برای شروع، اولین سبک ورزشی را اضافه کنید.</div>}
    </div>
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
