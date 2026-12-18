"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, CalendarClock, Search, XCircle } from "lucide-react";
import { archiveClass, createClassSession, enrollStudent, saveClass, setClassSessionStatus, setClassStudentStatus } from "@/app/classes/actions";

type StyleOption = { id: string; name: string };
type TermOption = { id: string; name: string; status: string };
type StudentOption = { id: string; student_code: string; first_name: string; last_name: string; phone: string; status?: string };
type Enrollment = { student_id: string; status: "active" | "paused" | "completed"; student: StudentOption | null };
type Session = { id: string; title: string; starts_at: string; ends_at: string; status: "scheduled" | "completed" | "cancelled"; notes: string | null };
type ClassRow = {
  id: string; code: string; name: string; style_id: string | null; term_id: string | null;
  coach_name: string | null; location: string | null; capacity: number; description: string | null;
  status: "draft" | "active" | "paused" | "completed" | "archived"; sessions: Session[]; enrollments: Enrollment[];
};

const classStatus: Record<ClassRow["status"], string> = {
  draft: "پیش‌نویس", active: "فعال", paused: "متوقف", completed: "پایان‌یافته", archived: "بایگانی‌شده"
};
const sessionStatus: Record<Session["status"], string> = {
  scheduled: "برنامه‌ریزی‌شده", completed: "برگزارشده", cancelled: "لغوشده"
};
const dateLabel = (value: string) => new Date(value).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });

export default function ClassesManager({ initialClasses, styles, terms, students, loadError }: {
  initialClasses: ClassRow[]; styles: StyleOption[]; terms: TermOption[]; students: StudentOption[]; loadError: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ClassRow | null>(null);
  const [sessionClass, setSessionClass] = useState<ClassRow | null>(null);
  const [rosterClass, setRosterClass] = useState<ClassRow | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => initialClasses.filter((item) =>
    `${item.name} ${item.code} ${item.coach_name ?? ""}`.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"))
  ), [initialClasses, query]);

  function submitClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (editing) data.set("id", editing.id);
    startTransition(async () => {
      const result = await saveClass(data);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "ذخیره شد."); setError(""); setEditing(null); router.refresh();
    });
  }

  function submitSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // datetime-local has no timezone; convert in the browser so the server receives an unambiguous UTC instant.
    for (const key of ["starts_at", "ends_at"]) {
      const localValue = String(data.get(key) ?? "");
      const localDate = new Date(localValue);
      if (localValue && Number.isFinite(localDate.getTime())) data.set(key, localDate.toISOString());
    }
    startTransition(async () => {
      const result = await createClassSession(data);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "جلسه ثبت شد."); setError(""); setSessionClass(null); router.refresh();
    });
  }

  function addStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rosterClass) return;
    const data = new FormData(event.currentTarget);
    const studentId = String(data.get("student_id") ?? "");
    startTransition(async () => {
      const result = await enrollStudent(rosterClass.id, studentId);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "هنرجو اضافه شد."); setError(""); setRosterClass(null); router.refresh();
    });
  }

  function changeEnrollment(enrollment: Enrollment, status: "paused" | "completed") {
    if (!rosterClass) return;
    startTransition(async () => {
      const result = await setClassStudentStatus(rosterClass.id, enrollment.student_id, status);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "وضعیت عضویت تغییر کرد."); setError(""); setRosterClass(null); router.refresh();
    });
  }

  function archive(item: ClassRow) {
    if (!window.confirm(`کلاس «${item.name}» بایگانی شود؟ سوابق حذف نخواهند شد.`)) return;
    startTransition(async () => {
      const result = await archiveClass(item.id);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "بایگانی شد."); setError(""); router.refresh();
    });
  }

  function updateSession(session: Session, status: Session["status"]) {
    startTransition(async () => {
      const result = await setClassSessionStatus(session.id, status);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "به‌روزرسانی شد."); setError(""); router.refresh();
    });
  }

  const activeCount = initialClasses.filter((item) => item.status === "active").length;
  const sessionCount = initialClasses.reduce((sum, item) => sum + item.sessions.length, 0);

  return <div className="content students-content">
    <div className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> برنامه‌ریزی آموزشی</div><h1>کلاس‌ها و جلسات</h1><p>تعریف گروه‌های آموزشی، ظرفیت، مربی و زمان‌بندی جلسات.</p></div></div>
    {(message || error || loadError) && <div className={error || loadError ? "student-alert student-alert-error" : "student-alert student-alert-success"} role={error || loadError ? "alert" : "status"}>{error || loadError || message}</div>}
    <section className="metrics-grid student-stats">
      <article className="metric-card"><p className="metric-label">کل کلاس‌ها</p><div className="metric-value">{initialClasses.length.toLocaleString("fa-IR")}</div><div className="metric-foot">گروه‌های ثبت‌شده</div></article>
      <article className="metric-card"><p className="metric-label">کلاس‌های فعال</p><div className="metric-value">{activeCount.toLocaleString("fa-IR")}</div><div className="metric-foot">در حال برگزاری</div></article>
      <article className="metric-card"><p className="metric-label">جلسات زمان‌بندی‌شده</p><div className="metric-value">{sessionCount.toLocaleString("fa-IR")}</div><div className="metric-foot">تمام وضعیت‌ها</div></article>
    </section>

    <section className="panel students-panel" style={{ padding: 20 }}>
      <div className="students-toolbar"><div><h3>{editing ? "ویرایش کلاس" : "ایجاد کلاس جدید"}</h3><p>فیلدهای ستاره‌دار الزامی هستند.</p></div>{editing && <button className="button button-secondary" type="button" onClick={() => setEditing(null)}>لغو ویرایش</button>}</div>
      <form className="student-form" onSubmit={submitClass}>
        <div className="student-form-grid">
          <label>نام کلاس *<input name="name" required minLength={2} maxLength={120} defaultValue={editing?.name ?? ""} placeholder="مثلاً بدمینتون مقدماتی"/></label>
          <label>کد کلاس *<input name="code" required minLength={2} maxLength={32} dir="ltr" defaultValue={editing?.code ?? ""} placeholder="BAD-1406-A"/></label>
          <label>سبک ورزشی<select name="style_id" defaultValue={editing?.style_id ?? ""}><option value="">بدون انتخاب</option>{styles.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>ترم<select name="term_id" defaultValue={editing?.term_id ?? ""}><option value="">بدون انتخاب</option>{terms.filter((t) => t.status !== "archived").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label>نام مربی<input name="coach_name" maxLength={120} defaultValue={editing?.coach_name ?? ""}/></label>
          <label>محل برگزاری<input name="location" maxLength={160} defaultValue={editing?.location ?? ""} placeholder="سالن اصلی"/></label>
          <label>ظرفیت<input name="capacity" type="number" min={1} max={500} required defaultValue={editing?.capacity ?? 20}/></label>
          <label>وضعیت<select name="status" defaultValue={editing?.status === "archived" ? "draft" : editing?.status ?? "draft"}><option value="draft">پیش‌نویس</option><option value="active">فعال</option><option value="paused">متوقف</option><option value="completed">پایان‌یافته</option></select></label>
          <label className="student-form-full">توضیحات<textarea name="description" rows={2} maxLength={1500} defaultValue={editing?.description ?? ""}/></label>
        </div>
        <div className="student-modal-actions"><button className="button button-primary" type="submit" disabled={pending}>{pending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت کلاس"}</button></div>
      </form>
    </section>

    <section className="panel students-panel">
      <div className="students-toolbar"><div><h3>فهرست کلاس‌ها</h3><p>{filtered.length.toLocaleString("fa-IR")} کلاس</p></div><label className="students-search"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجوی نام، کد یا مربی..." aria-label="جستجوی کلاس"/></label></div>
      <div className="class-list">
        {filtered.map((item) => <article key={item.id} className="class-card" style={{ padding: 16, borderBottom: "1px solid var(--border, #333)" }}>
          <div className="students-toolbar">
            <div><div className="student-identity"><strong>{item.name}</strong><small dir="ltr">{item.code} · {classStatus[item.status]}</small></div><p>{item.coach_name || "مربی تعیین نشده"} · {item.location || "محل تعیین نشده"} · ظرفیت {item.capacity.toLocaleString("fa-IR")} نفر</p></div>
            <div className="term-actions">
              <button className="student-edit-button" type="button" onClick={() => { setEditing(item); window.scrollTo({ top: 0, behavior: "smooth" }); }}>ویرایش</button>
              <button className="student-edit-button" type="button" onClick={() => setSessionClass(item)}><CalendarClock size={14}/> افزودن جلسه</button>
              <button className="student-edit-button" type="button" onClick={() => setRosterClass(item)}>مدیریت هنرجویان ({item.enrollments.filter((entry) => entry.status === "active").length}/{item.capacity})</button>
              {item.status !== "archived" && <button className="term-archive-button" type="button" disabled={pending} onClick={() => archive(item)}><Archive size={14}/> بایگانی</button>}
            </div>
          </div>
          <div className="class-roster" style={{ marginTop: 14, padding: 14, borderRadius: 12, background: "var(--surface-soft, rgba(255,255,255,.03))" }}>
            <div className="students-toolbar"><div><strong>ظرفیت و عضویت</strong><p>{item.enrollments.filter((entry) => entry.status === "active").length.toLocaleString("fa-IR")} نفر از {item.capacity.toLocaleString("fa-IR")} نفر ظرفیت</p></div><div className="metric-foot">{Math.max(0, item.capacity - item.enrollments.filter((entry) => entry.status === "active").length).toLocaleString("fa-IR")} ظرفیت خالی</div></div>
            <div className="term-actions" style={{ marginTop: 8 }}>
              {item.enrollments.filter((entry) => entry.status === "active").slice(0, 5).map((entry) => <span key={entry.student_id} style={{ padding: "5px 9px", borderRadius: 999, border: "1px solid var(--border, #444)", fontSize: 12 }}>{entry.student ? entry.student.first_name + " " + entry.student.last_name : "هنرجوی ثبت‌شده"}</span>)}
              {item.enrollments.filter((entry) => entry.status === "active").length > 5 && <span className="metric-foot">و { (item.enrollments.filter((entry) => entry.status === "active").length - 5).toLocaleString("fa-IR")} نفر دیگر</span>}
              {item.enrollments.filter((entry) => entry.status === "active").length === 0 && <span className="metric-foot">هنوز هنرجویی عضو این کلاس نیست.</span>}
            </div>
          </div>
          <div className="class-sessions">
            {item.sessions.length ? item.sessions.map((s) => <div key={s.id} className="health-item" style={{ gap: 10, flexWrap: "wrap" }}>
              <div><CalendarClock size={15}/> <strong>{s.title}</strong> · {dateLabel(s.starts_at)} تا {dateLabel(s.ends_at)} · {sessionStatus[s.status]}</div>
              <div className="term-actions">
                {s.status !== "completed" && <button className="student-edit-button" type="button" disabled={pending} onClick={() => updateSession(s, "completed")}>ثبت برگزاری</button>}
                {s.status === "scheduled" && <button className="term-archive-button" type="button" disabled={pending} onClick={() => updateSession(s, "cancelled")}>لغو جلسه</button>}
              </div>
            </div>) : <p className="metric-foot">هنوز جلسه‌ای برای این کلاس ثبت نشده است.</p>}
          </div>
        </article>)}
        {!filtered.length && <div className="empty-search">کلاسی برای نمایش پیدا نشد.</div>}
      </div>
    </section>

    {rosterClass && <div className="student-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !pending) setRosterClass(null); }}>
      <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="roster-title">
        <div className="student-modal-heading"><div><span className="eyebrow"><span className="live-dot"/> مدیریت ظرفیت</span><h2 id="roster-title">هنرجویان · {rosterClass.name}</h2><p>{rosterClass.enrollments.filter((entry) => entry.status === "active").length} عضو فعال از ظرفیت {rosterClass.capacity}</p></div><button className="icon-button" type="button" onClick={() => setRosterClass(null)} aria-label="بستن"><XCircle size={18}/></button></div>
        <form className="student-form" onSubmit={addStudent}>
          <label>افزودن هنرجوی فعال
            <select name="student_id" required defaultValue="" disabled={rosterClass.status !== "active" || rosterClass.enrollments.filter((entry) => entry.status === "active").length >= rosterClass.capacity}>
              <option value="" disabled>انتخاب هنرجو...</option>
              {students.filter((student) => !rosterClass.enrollments.some((entry) => entry.student_id === student.id && entry.status === "active")).map((student) => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} · {student.student_code}</option>)}
            </select>
          </label>
          {rosterClass.status !== "active" && <p className="metric-foot">برای ثبت‌نام، ابتدا وضعیت کلاس را فعال کنید.</p>}
          {rosterClass.enrollments.filter((entry) => entry.status === "active").length >= rosterClass.capacity && <p className="metric-foot">ظرفیت این کلاس تکمیل شده است.</p>}
          <div className="student-modal-actions"><button className="button button-secondary" type="button" onClick={() => setRosterClass(null)}>بستن</button><button className="button button-primary" type="submit" disabled={pending || rosterClass.status !== "active" || rosterClass.enrollments.filter((entry) => entry.status === "active").length >= rosterClass.capacity}>{pending ? "در حال ثبت..." : "افزودن به کلاس"}</button></div>
        </form>
        <div className="class-roster-list">
          {rosterClass.enrollments.map((entry) => <div key={entry.student_id} className="health-item" style={{ justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div><strong>{entry.student ? entry.student.first_name + " " + entry.student.last_name : "هنرجوی ثبت‌شده"}</strong><p className="metric-foot">{entry.student?.student_code ?? entry.student_id} · {entry.status === "active" ? "عضو فعال" : entry.status === "paused" ? "متوقف" : "پایان‌یافته"}</p></div>
            {entry.status === "active" && <div className="term-actions"><button className="term-archive-button" type="button" disabled={pending} onClick={() => changeEnrollment(entry, "paused")}>توقف عضویت</button><button className="student-edit-button" type="button" disabled={pending} onClick={() => changeEnrollment(entry, "completed")}>پایان عضویت</button></div>}
          </div>)}
          {!rosterClass.enrollments.length && <p className="metric-foot">فهرست عضویت خالی است.</p>}
        </div>
      </section>
    </div>}
    {sessionClass && <div className="student-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !pending) setSessionClass(null); }}>
      <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="session-title">
        <div className="student-modal-heading"><div><span className="eyebrow"><span className="live-dot"/> زمان‌بندی</span><h2 id="session-title">افزودن جلسه · {sessionClass.name}</h2></div><button className="icon-button" type="button" onClick={() => setSessionClass(null)} aria-label="بستن"><XCircle size={18}/></button></div>
        <form className="student-form" onSubmit={submitSession}>
          <input type="hidden" name="class_id" value={sessionClass.id}/>
          <label>عنوان جلسه<input name="title" minLength={2} maxLength={120} defaultValue="جلسه آموزشی" required/></label>
          <div className="student-form-grid">
            <label>شروع<input name="starts_at" type="datetime-local" required/></label>
            <label>پایان<input name="ends_at" type="datetime-local" required/></label>
            <label className="student-form-full">توضیحات<textarea name="notes" rows={2} maxLength={1000}/></label>
          </div>
          <div className="student-modal-actions"><button className="button button-secondary" type="button" onClick={() => setSessionClass(null)}>انصراف</button><button className="button button-primary" type="submit" disabled={pending}>{pending ? "در حال ثبت..." : "ثبت جلسه"}</button></div>
        </form>
      </section>
    </div>}
  </div>;
}