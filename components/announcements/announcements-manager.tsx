"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, Bell, FilePlus2, Pencil, Search, Send, X, AlertCircle, CheckCircle2, FileText } from "lucide-react";
import FormSelect from "@/components/shared/form-select";
import { archiveAnnouncement, saveAnnouncement } from "@/app/announcements/actions";

type Announcement = {
  id: string;
  title: string;
  body: string;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

const labels: Record<Announcement["status"], string> = {
  draft: "پیش‌نویس",
  published: "منتشرشده",
  archived: "بایگانی‌شده"
};
const classes: Record<Announcement["status"], string> = {
  draft: "status-wait",
  published: "status-done",
  archived: "status-blocked"
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
}

export default function AnnouncementsManager({
  initialAnnouncements,
  canCreate,
  canUpdate,
  loadError
}: {
  initialAnnouncements: Announcement[];
  canCreate: boolean;
  canUpdate: boolean;
  loadError: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Announcement["status"]>("all");
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [statusDraft, setStatusDraft] = useState<"draft" | "published">("draft");
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => initialAnnouncements.filter(item => {
    const search = `${item.title} ${item.body}`.toLocaleLowerCase("fa");
    return search.includes(query.trim().toLocaleLowerCase("fa")) && (status === "all" || item.status === status);
  }), [initialAnnouncements, query, status]);

  const publishedCount = initialAnnouncements.filter(item => item.status === "published").length;
  const draftCount = initialAnnouncements.filter(item => item.status === "draft").length;
  const archivedCount = initialAnnouncements.filter(item => item.status === "archived").length;

  function openCreate() {
    setEditing(null);
    setStatusDraft("draft");
    setErrorMessage("");
    setMessage("");
    setModalOpen(true);
  }

  function openEdit(item: Announcement) {
    setEditing(item);
    setStatusDraft(item.status === "published" ? "published" : "draft");
    setErrorMessage("");
    setMessage("");
    setModalOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveAnnouncement(formData);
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

  function archive(item: Announcement) {
    if (!window.confirm(`اعلان «${item.title}» بایگانی شود؟ سابقه آن حذف نخواهد شد.`)) return;
    startTransition(async () => {
      const result = await archiveAnnouncement(item.id);
      if (result.error) {
        setErrorMessage(result.error);
        setMessage("");
        return;
      }
      setMessage(result.success ?? "اعلان بایگانی شد.");
      setErrorMessage("");
      router.refresh();
    });
  }

  return (
    <div className="content students-content">
      <div className="module-heading">
        <div>
          <div className="eyebrow"><span className="live-dot"/> اطلاع‌رسانی و ارتباطات سامانه</div>
          <h1>مدیریت اعلان‌ها</h1>
          <p>اعلان‌های داخلی را ایجاد کنید، منتشر کنید یا برای حفظ سوابق بایگانی کنید.</p>
        </div>
        {canCreate && <button className="button button-primary" type="button" onClick={openCreate}><FilePlus2 size={16}/> اعلان جدید</button>}
      </div>

      {message && <div className="student-alert student-alert-success" role="status"><CheckCircle2 size={16}/>{message}</div>}
      {(loadError || errorMessage) && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{errorMessage || loadError}</div>}

      <section className="metrics-grid student-stats" aria-label="آمار اعلان‌ها">
        <article className="metric-card"><div className="metric-top"><div className="metric-icon violet"><Bell size={19}/></div></div><p className="metric-label">کل اعلان‌ها</p><div className="metric-value">{initialAnnouncements.length.toLocaleString("fa-IR")}</div><div className="metric-foot">سوابق ثبت‌شده</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon green"><Send size={19}/></div></div><p className="metric-label">منتشرشده</p><div className="metric-value">{publishedCount.toLocaleString("fa-IR")}</div><div className="metric-foot">اعلان‌های فعال</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon orange"><FileText size={19}/></div></div><p className="metric-label">پیش‌نویس</p><div className="metric-value">{draftCount.toLocaleString("fa-IR")}</div><div className="metric-foot">منتشرنشده</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon blue"><Archive size={19}/></div></div><p className="metric-label">بایگانی‌شده</p><div className="metric-value">{archivedCount.toLocaleString("fa-IR")}</div><div className="metric-foot">سوابق نگهداری‌شده</div></article>
      </section>

      <section className="panel students-panel">
        <div className="students-toolbar">
          <div><h3>فهرست اعلان‌ها</h3><p>{initialAnnouncements.length.toLocaleString("fa-IR")} اعلان ثبت‌شده</p></div>
          <div className="students-filters">
            <label className="students-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="جستجوی عنوان یا متن..." aria-label="جستجوی اعلان‌ها"/></label>
            <FormSelect className="students-status-filter" value={status} onValueChange={value => setStatus(value as "all" | Announcement["status"])} ariaLabel="فیلتر وضعیت" options={[{value:"all",label:"همه وضعیت‌ها"},{value:"published",label:"منتشرشده"},{value:"draft",label:"پیش‌نویس"},{value:"archived",label:"بایگانی‌شده"}]}/>
          </div>
        </div>
        <div className="table-wrap">
          <table className="students-table">
            <thead><tr><th>عنوان و متن</th><th>وضعیت</th><th>تاریخ انتشار</th><th>آخرین تغییر</th><th>عملیات</th></tr></thead>
            <tbody>
              {filtered.length ? filtered.map(item => <tr key={item.id}>
                <td><div className="student-identity"><strong>{item.title}</strong><small className="announcement-preview">{item.body}</small></div></td>
                <td><span className={`status-pill ${classes[item.status]}`}>{labels[item.status]}</span></td>
                <td className="time-cell">{item.published_at ? formatDate(item.published_at) : "—"}</td>
                <td className="time-cell">{formatDate(item.updated_at)}</td>
                <td><div className="term-actions">{canUpdate && <><button className="student-edit-button" type="button" onClick={() => openEdit(item)} disabled={item.status === "archived" || isPending}><Pencil size={14}/> ویرایش</button>{item.status !== "archived" && <button className="term-archive-button" type="button" onClick={() => archive(item)} disabled={isPending} aria-label={`بایگانی اعلان ${item.title}`}><Archive size={14}/> بایگانی</button>}</>}</div></td>
              </tr>) : <tr><td colSpan={5} className="empty-search">{loadError ? "اطلاعات اعلان‌ها در دسترس نیست." : query || status !== "all" ? "اعلانی با این مشخصات پیدا نشد." : "هنوز اعلانی ثبت نشده است."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="users-table-footer"><span>{filtered.length.toLocaleString("fa-IR")} مورد از {initialAnnouncements.length.toLocaleString("fa-IR")} اعلان</span><span>حذف فیزیکی غیرفعال است؛ سوابق بایگانی می‌شوند.</span></div>
      </section>

      {modalOpen && <div className="announcement-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !isPending) setModalOpen(false); }}>
        <section className="announcement-modal panel" role="dialog" aria-modal="true" aria-labelledby="announcement-modal-title">
          <div className="announcement-modal-heading"><div><h2 id="announcement-modal-title">{editing ? "ویرایش اعلان" : "ایجاد اعلان جدید"}</h2><p>عنوان و متن را وارد کنید و وضعیت انتشار را انتخاب کنید.</p></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} disabled={isPending} aria-label="بستن"><X size={18}/></button></div>
          <form onSubmit={submit} className="announcement-form">
            {editing && <input type="hidden" name="id" value={editing.id}/>}
            <label>عنوان اعلان<input name="title" required minLength={2} maxLength={120} defaultValue={editing?.title ?? ""} placeholder="مثلاً اطلاعیه تغییر ساعت کلاس‌ها"/></label>
            <label>متن اعلان<textarea name="body" required minLength={2} maxLength={5000} rows={6} defaultValue={editing?.body ?? ""} placeholder="متن کامل اطلاعیه را بنویسید..."/></label>
            <label>وضعیت انتشار<FormSelect name="status" value={statusDraft} onValueChange={value => setStatusDraft(value as "draft" | "published")} ariaLabel="وضعیت انتشار" options={[{value:"draft",label:"پیش‌نویس"},{value:"published",label:"انتشار اعلان"}]}/></label>
            <div className="announcement-form-note">اعلان منتشرشده در این نسخه در فهرست مدیریت ثبت می‌شود؛ ارسال پیامک، ایمیل یا پوش نوتیفیکیشن هنوز فعال نیست.</div>
            {errorMessage && <div className="student-alert student-alert-error" role="alert">{errorMessage}</div>}
            <div className="announcement-form-actions"><button className="button button-light" type="button" onClick={() => setModalOpen(false)} disabled={isPending}>انصراف</button><button className="button button-primary" type="submit" disabled={isPending}>{isPending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت اعلان"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
