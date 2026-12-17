"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, CalendarDays, CheckCircle2, Clock3, FilePlus2, Pencil, Search, X, AlertCircle } from "lucide-react";
import type { Tables } from "@/lib/supabase/database.types";
import { archiveTerm, saveTerm } from "@/app/terms/actions";
import FormSelect from "@/components/shared/form-select";

type Term = Tables<"terms">;
type TermStatus = Term["status"];

const statusLabels: Record<TermStatus, string> = {
  draft: "پیش‌نویس",
  active: "فعال",
  completed: "پایان‌یافته",
  archived: "بایگانی‌شده"
};
const statusClasses: Record<TermStatus, string> = {
  draft: "status-wait",
  active: "status-done",
  completed: "status-progress",
  archived: "status-blocked"
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("fa-IR");
}

export default function TermsManager({ initialTerms, loadError }: { initialTerms: Term[]; loadError: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | TermStatus>("all");
  const [editing, setEditing] = useState<Term | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => initialTerms.filter((term) => {
    const haystack = `${term.code} ${term.name} ${term.description ?? ""}`;
    return haystack.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"))
      && (status === "all" || term.status === status);
  }), [initialTerms, query, status]);

  const activeCount = initialTerms.filter((term) => term.status === "active").length;
  const draftCount = initialTerms.filter((term) => term.status === "draft").length;
  const archivedCount = initialTerms.filter((term) => term.status === "archived").length;

  function openCreate() {
    setEditing(null);
    setErrorMessage("");
    setMessage("");
    setModalOpen(true);
  }
  function openEdit(term: Term) {
    setEditing(term);
    setErrorMessage("");
    setMessage("");
    setModalOpen(true);
  }
  function submitTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveTerm(formData);
      if (result.error) {
        setErrorMessage(result.error);
        setMessage("");
        return;
      }
      setModalOpen(false);
      setEditing(null);
      setErrorMessage("");
      setMessage(result.success ?? "عملیات انجام شد.");
      router.refresh();
    });
  }
  function handleArchive(term: Term) {
    if (!window.confirm(`ترم «${term.name}» بایگانی شود؟ سوابق آن حذف نخواهد شد.`)) return;
    startTransition(async () => {
      const result = await archiveTerm(term.id);
      if (result.error) {
        setErrorMessage(result.error);
        setMessage("");
        return;
      }
      setMessage(result.success ?? "ترم بایگانی شد.");
      setErrorMessage("");
      router.refresh();
    });
  }

  return (
    <div className="content students-content">
      <div className="module-heading">
        <div>
          <div className="eyebrow"><span className="live-dot"/> دوره‌های آموزشی و بازه‌های زمانی</div>
          <h1>مدیریت ترم‌ها</h1>
          <p>ترم‌ها را تعریف کنید، بازه زمانی و وضعیت آن‌ها را مدیریت کنید.</p>
        </div>
        <button className="button button-primary" type="button" onClick={openCreate}><FilePlus2 size={16}/> ایجاد ترم</button>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {(loadError || errorMessage) && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{errorMessage || loadError}</div>}

      <section className="metrics-grid student-stats" aria-label="آمار ترم‌ها">
        <article className="metric-card"><div className="metric-top"><div className="metric-icon violet"><CalendarDays size={19}/></div></div><p className="metric-label">کل ترم‌ها</p><div className="metric-value">{initialTerms.length.toLocaleString("fa-IR")}</div><div className="metric-foot">ترم‌های ثبت‌شده</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon green"><CheckCircle2 size={19}/></div></div><p className="metric-label">ترم فعال</p><div className="metric-value">{activeCount.toLocaleString("fa-IR")}</div><div className="metric-foot">در حال برگزاری</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon orange"><Clock3 size={19}/></div></div><p className="metric-label">پیش‌نویس</p><div className="metric-value">{draftCount.toLocaleString("fa-IR")}</div><div className="metric-foot">آماده برنامه‌ریزی</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon blue"><Archive size={19}/></div></div><p className="metric-label">بایگانی‌شده</p><div className="metric-value">{archivedCount.toLocaleString("fa-IR")}</div><div className="metric-foot">سوابق نگهداری‌شده</div></article>
      </section>

      <section className="panel students-panel">
        <div className="students-toolbar">
          <div><h3>فهرست ترم‌ها</h3><p>{initialTerms.length.toLocaleString("fa-IR")} ترم ثبت‌شده</p></div>
          <div className="students-filters">
            <label className="students-search"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="عنوان، کد یا توضیحات..." aria-label="جستجوی ترم‌ها"/></label>
            <FormSelect className="students-status-filter" value={status} onValueChange={value => setStatus(value as "all" | TermStatus)} ariaLabel="فیلتر وضعیت" options={[{ value: "all", label: "همه وضعیت‌ها" }, { value: "draft", label: "پیش‌نویس" }, { value: "active", label: "فعال" }, { value: "completed", label: "پایان‌یافته" }, { value: "archived", label: "بایگانی‌شده" }]}/>
          </div>
        </div>
        <div className="table-wrap">
          <table className="students-table">
            <thead><tr><th>عنوان ترم</th><th>کد</th><th>شروع</th><th>پایان</th><th>وضعیت</th><th>عملیات</th></tr></thead>
            <tbody>
              {filtered.length ? filtered.map((term) => <tr key={term.id}>
                <td><div className="student-identity"><strong>{term.name}</strong><small>{term.description || "بدون توضیحات"}</small></div></td>
                <td className="student-code" dir="ltr">{term.code}</td>
                <td className="time-cell">{formatDate(term.start_date)}</td>
                <td className="time-cell">{formatDate(term.end_date)}</td>
                <td><span className={`status-pill ${statusClasses[term.status]}`}>{statusLabels[term.status]}</span></td>
                <td><div className="term-actions"><button className="student-edit-button" type="button" onClick={() => openEdit(term)}><Pencil size={14}/> ویرایش</button>{term.status !== "archived" && <button className="term-archive-button" type="button" onClick={() => handleArchive(term)} disabled={isPending} aria-label={`بایگانی ترم ${term.name}`}><Archive size={14}/> بایگانی</button>}</div></td>
              </tr>) : <tr><td colSpan={6} className="empty-search">{loadError ? "داده‌ای برای نمایش در دسترس نیست." : "ترمی با این مشخصات پیدا نشد."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="students-table-footer"><span>نمایش {filtered.length.toLocaleString("fa-IR")} از {initialTerms.length.toLocaleString("fa-IR")} ترم</span><span>ترم حذف فیزیکی نمی‌شود.</span></div>
      </section>

      {modalOpen && <div className="student-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isPending) setModalOpen(false); }}>
        <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="term-form-title">
          <div className="student-modal-heading"><div><span className="eyebrow"><span className="live-dot"/> مشخصات دوره</span><h2 id="term-form-title">{editing ? "ویرایش ترم" : "ایجاد ترم جدید"}</h2></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="بستن فرم" disabled={isPending}><X size={18}/></button></div>
          <form className="student-form" onSubmit={submitTerm}>
            <input type="hidden" name="id" value={editing?.id ?? ""}/>
            <div className="student-form-grid">
              <label>عنوان ترم<input name="name" required minLength={2} maxLength={120} defaultValue={editing?.name ?? ""} placeholder="مثلاً ترم بهار ۱۴۰۶"/></label>
              <label>کد ترم<input name="code" required minLength={2} maxLength={32} dir="ltr" defaultValue={editing?.code ?? ""} placeholder="SPRING-1406"/></label>
              <label>تاریخ شروع<input name="start_date" type="date" required defaultValue={editing?.start_date ?? ""}/></label>
              <label>تاریخ پایان<input name="end_date" type="date" required defaultValue={editing?.end_date ?? ""}/></label>
              <label>وضعیت<FormSelect name="status" defaultValue={editing?.status ?? "draft"} options={[{ value: "draft", label: "پیش‌نویس" }, { value: "active", label: "فعال" }, { value: "completed", label: "پایان‌یافته" }, { value: "archived", label: "بایگانی‌شده" }]}/></label>
              <label className="student-form-full">توضیحات<textarea name="description" rows={3} maxLength={1000} defaultValue={editing?.description ?? ""} placeholder="توضیحات یا نکات اجرایی ترم..."/></label>
            </div>
            {errorMessage && <div className="student-alert student-alert-error" role="alert">{errorMessage}</div>}
            <div className="student-modal-actions"><button className="button button-secondary" type="button" onClick={() => setModalOpen(false)} disabled={isPending}>انصراف</button><button className="button button-primary" type="submit" disabled={isPending}>{isPending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت ترم"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
