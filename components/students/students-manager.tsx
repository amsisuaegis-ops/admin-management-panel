"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, UserPlus, Users, UserCheck, PauseCircle, GraduationCap, Pencil, X, Save, AlertCircle, Eye, Copy, Link2 } from "lucide-react";
import type { Tables } from "@/lib/supabase/database.types";
import { saveStudent } from "@/app/students/actions";
import StudentInviteButton from "@/components/students/student-invite-button";
import StudentPasswordResetButton from "@/components/students/student-password-reset-button";
import FormSelect from "@/components/shared/form-select";
import styles from "./students-manager.module.css";

type Student = Tables<"students">;
type StudentStatus = Student["status"];

const statusLabels: Record<StudentStatus, string> = {
  active: "فعال",
  paused: "متوقف",
  graduated: "فارغ‌التحصیل"
};

const statusClasses: Record<StudentStatus, string> = {
  active: "status-done",
  paused: "status-wait",
  graduated: "status-progress"
};

function initials(student: Student) {
  return `${student.first_name.slice(0, 1)}${student.last_name.slice(0, 1)}`;
}

export default function StudentsManager({ initialStudents, loadError }: { initialStudents: Student[]; loadError: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | StudentStatus>("all");
  const [accountStatus, setAccountStatus] = useState<"all" | "connected" | "pending">("all");
  const [editing, setEditing] = useState<Student | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => initialStudents.filter((student) => {
    const haystack = `${student.student_code} ${student.first_name} ${student.last_name} ${student.phone} ${student.email ?? ""}`;
    return haystack.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"))
      && (status === "all" || student.status === status)
      && (accountStatus === "all" || (accountStatus === "connected" ? Boolean(student.auth_user_id) : !student.auth_user_id));
  }), [initialStudents, query, status, accountStatus]);

  const activeCount = initialStudents.filter((student) => student.status === "active").length;
  const pausedCount = initialStudents.filter((student) => student.status === "paused").length;
  const graduatedCount = initialStudents.filter((student) => student.status === "graduated").length;
  const connectedCount = initialStudents.filter((student) => Boolean(student.auth_user_id)).length;
  const pendingAccountCount = initialStudents.length - connectedCount;

  function openCreate() {
    setEditing(null);
    setMessage("");
    setInviteUrl("");
    setErrorMessage("");
    setModalOpen(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setMessage("");
    setInviteUrl("");
    setErrorMessage("");
    setModalOpen(true);
  }

  function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveStudent(formData);
      if (result.error) {
        setErrorMessage(result.error);
        setMessage("");
        return;
      }
      setModalOpen(false);
      setEditing(null);
      setErrorMessage("");
      setMessage(result.inviteError
        ? `${result.success ?? "پرونده ثبت شد."} ${result.inviteError}`
        : result.success ?? "عملیات انجام شد.");
      setInviteUrl(result.inviteToken
        ? `${window.location.origin}/activate-student?token=${encodeURIComponent(result.inviteToken)}`
        : "");
      router.refresh();
    });
  }

  async function copyActivationLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setMessage("لینک فعال‌سازی کپی شد؛ آن را فقط در اختیار هنرجوی مربوط قرار دهید.");
    } catch {
      setMessage("کپی خودکار در دسترس نیست؛ لینک را از بخش زیر انتخاب و کپی کنید.");
    }
  }

  return (
    <div className="content students-content">
      <div className="module-heading">
        <div>
          <div className="eyebrow"><span className="live-dot"/> پرونده و وضعیت عضویت</div>
          <h1>مدیریت هنرجویان</h1>
          <p className={styles.pageDescription}>مدیریت پرونده‌ها، وضعیت عضویت و دسترسی حساب‌های هنرجویان</p>
        </div>
        <div className="welcome-actions">
          <Link className="button button-light" href="/student-preview"><Eye size={15}/> پیش‌نمایش برنامه ورزشی آزمایشی</Link>
          <button className="button button-primary" type="button" onClick={openCreate}><UserPlus size={16}/> افزودن هنرجو</button>
        </div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">
        <div>{message}</div>
        {inviteUrl && <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
          <code dir="ltr" style={{ overflowWrap: "anywhere" }}>{inviteUrl}</code>
          <button className="button button-light" type="button" onClick={copyActivationLink}><Copy size={14}/> کپی لینک</button>
          <a className="button button-light" href={inviteUrl} target="_blank" rel="noreferrer"><Link2 size={14}/> باز کردن لینک</a>
        </div>}
      </div>}
      {loadError && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{loadError}</div>}

      <section className="metrics-grid student-stats" aria-label="آمار هنرجویان">
        <article className="metric-card"><div className="metric-top"><div className="metric-icon violet"><Users size={19}/></div></div><p className="metric-label">کل پرونده‌ها</p><div className="metric-value">{initialStudents.length.toLocaleString("fa-IR")}</div><div className="metric-foot">اطلاعات ثبت‌شده در سامانه</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon green"><UserCheck size={19}/></div></div><p className="metric-label">هنرجویان فعال</p><div className="metric-value">{activeCount.toLocaleString("fa-IR")}</div><div className="metric-foot">عضویت فعال</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon orange"><PauseCircle size={19}/></div></div><p className="metric-label">عضویت متوقف</p><div className="metric-value">{pausedCount.toLocaleString("fa-IR")}</div><div className="metric-foot">نیازمند پیگیری</div></article>
        <article className="metric-card"><div className="metric-top"><div className="metric-icon blue"><GraduationCap size={19}/></div></div><p className="metric-label">فارغ‌التحصیل</p><div className="metric-value">{graduatedCount.toLocaleString("fa-IR")}</div><div className="metric-foot">پرونده‌های تکمیل‌شده</div></article>
      </section>

      <section className="panel students-panel">
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitle}>
            <div><span className={styles.sectionKicker}>مدیریت پرونده‌ها</span><h3>فهرست هنرجویان</h3><p>پرونده‌ها بر اساس وضعیت عضویت و اتصال حساب دسته‌بندی شده‌اند.</p></div>
            <span className={styles.totalBadge}>{initialStudents.length.toLocaleString("fa-IR")} پرونده</span>
          </div>
          <div className={styles.membershipTabs} role="group" aria-label="دسته‌بندی بر اساس وضعیت عضویت">
            <button type="button" className={status === "all" ? styles.categoryActive : styles.categoryTab} onClick={() => setStatus("all")} aria-pressed={status === "all"}><span>همه</span><b>{initialStudents.length.toLocaleString("fa-IR")}</b></button>
            <button type="button" className={status === "active" ? styles.categoryActive : styles.categoryTab} onClick={() => setStatus("active")} aria-pressed={status === "active"}><span>فعال</span><b>{activeCount.toLocaleString("fa-IR")}</b></button>
            <button type="button" className={status === "paused" ? styles.categoryActive : styles.categoryTab} onClick={() => setStatus("paused")} aria-pressed={status === "paused"}><span>متوقف</span><b>{pausedCount.toLocaleString("fa-IR")}</b></button>
            <button type="button" className={status === "graduated" ? styles.categoryActive : styles.categoryTab} onClick={() => setStatus("graduated")} aria-pressed={status === "graduated"}><span>فارغ‌التحصیل</span><b>{graduatedCount.toLocaleString("fa-IR")}</b></button>
          </div>
          <div className={styles.directoryFilters}>
            <label className="students-search"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجوی نام، کد یا تماس..." aria-label="جستجوی هنرجویان"/></label>
            <FormSelect className="students-status-filter" value={accountStatus} onValueChange={value => setAccountStatus(value as "all" | "connected" | "pending")} ariaLabel="فیلتر وضعیت حساب" options={[{ value: "all", label: "همه حساب‌ها" }, { value: "connected", label: "حساب متصل" }, { value: "pending", label: "نیازمند فعال‌سازی" }]}/>
          </div>
          <div className={styles.accountSummary} aria-label="خلاصه وضعیت حساب‌ها">
            <span><i className={styles.connectedDot}/> حساب متصل <b>{connectedCount.toLocaleString("fa-IR")}</b></span>
            <span><i className={styles.pendingDot}/> نیازمند فعال‌سازی <b>{pendingAccountCount.toLocaleString("fa-IR")}</b></span>
          </div>
        </div>

        <div className={styles.studentGrid}>
          {filtered.length ? filtered.map((student) => (
            <article className={styles.studentCard} key={student.id}>
              <div className={styles.cardTop}>
                <div className={styles.identity}>
                  <div className={`person-avatar lavender ${styles.avatar}`}>{initials(student)}</div>
                  <div className={styles.nameBlock}>
                    <strong>{student.first_name} {student.last_name}</strong>
                    <span dir="ltr">{student.student_code}</span>
                  </div>
                </div>
                <span className={`status-pill ${statusClasses[student.status]}`}>{statusLabels[student.status]}</span>
              </div>
              <div className={styles.cardSections}>
                <div className={styles.cardSection}>
                  <span className={styles.sectionLabel}>اطلاعات تماس</span>
                  <b dir="ltr">{student.phone || "ثبت نشده"}</b>
                </div>
                <div className={styles.cardSection}>
                  <span className={styles.sectionLabel}>حساب کاربری</span>
                  <b className={student.auth_user_id ? styles.accountActive : styles.accountPending}>{student.auth_user_id ? "متصل" : "نیازمند فعال‌سازی"}</b>
                </div>
              </div>
              <div className={styles.cardBottom}>
                <div className={styles.cardActions}>
                  <Link href={`/students/${student.id}/preview`} className={styles.previewButton} aria-label={`مشاهده پنل ${student.first_name} ${student.last_name}`} title="مشاهده پنل هنرجو"><Eye size={13}/></Link>
                  {student.auth_user_id ? <><span className={styles.linked}>حساب فعال</span>{student.status === "active" && <StudentPasswordResetButton studentId={student.id}/>}</> : student.status === "active" ? <StudentInviteButton studentId={student.id}/> : null}
                  <button className={`student-edit-button ${styles.editButton}`} type="button" onClick={() => openEdit(student)} aria-label={`ویرایش پرونده ${student.first_name} ${student.last_name}`}><Pencil size={12}/></button>
                </div>
              </div>
            </article>
          )) : <div className={styles.emptyState}>{loadError ? "داده‌ای برای نمایش در دسترس نیست." : "هنرجویی با این مشخصات پیدا نشد."}</div>}
        </div>
        <div className={styles.footer}><span>نمایش <strong>{filtered.length.toLocaleString("fa-IR")}</strong> از <strong>{initialStudents.length.toLocaleString("fa-IR")}</strong> پرونده</span><span>حداکثر ۱۰۰ پرونده اخیر</span></div>
      </section>

      {modalOpen && <div className="student-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="student-form-title">
          <div className="student-modal-heading"><div><span className="eyebrow"><span className="live-dot"/> اطلاعات پرونده</span><h2 id="student-form-title">{editing ? "ویرایش هنرجو" : "ثبت هنرجوی جدید"}</h2></div><button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="بستن فرم"><X size={19}/></button></div>
          <form onSubmit={submitStudent}>
            <input type="hidden" name="id" value={editing?.id ?? ""}/>
            <div className="student-form-grid">
              <label>نام *<input name="first_name" required maxLength={80} defaultValue={editing?.first_name ?? ""} placeholder="نام هنرجو"/></label>
              <label>نام خانوادگی *<input name="last_name" required maxLength={100} defaultValue={editing?.last_name ?? ""} placeholder="نام خانوادگی"/></label>
              <label>شماره تماس *<input name="phone" required maxLength={24} inputMode="tel" dir="ltr" defaultValue={editing?.phone ?? ""} placeholder="+98..."/></label>
              <label>تاریخ تولد<input name="birth_date" type="date" defaultValue={editing?.birth_date ?? ""}/></label>
              <label>وضعیت عضویت<FormSelect name="status" defaultValue={editing?.status ?? "active"} options={[{ value: "active", label: "فعال" }, { value: "paused", label: "متوقف" }, { value: "graduated", label: "فارغ‌التحصیل" }]}/></label>
              <label>نام تماس اضطراری<input name="emergency_contact_name" maxLength={120} defaultValue={editing?.emergency_contact_name ?? ""} placeholder="نام و نسبت"/></label>
              <label>شماره تماس اضطراری<input name="emergency_contact_phone" maxLength={24} inputMode="tel" dir="ltr" defaultValue={editing?.emergency_contact_phone ?? ""} placeholder="شماره تماس"/></label>
              <label className="student-form-full">یادداشت پرونده<textarea name="notes" maxLength={2000} rows={3} defaultValue={editing?.notes ?? ""} placeholder="یادداشت‌های داخلی و ضروری درباره پرونده..."/></label>
            </div>
            <div className="student-term-note">اتصال هنرجو به ترم پس از تکمیل ماژول مدیریت ترم‌ها فعال می‌شود.</div>
            {errorMessage && <div className="student-alert student-alert-error" role="alert">{errorMessage}</div>}
            <div className="student-modal-actions"><button className="button button-light" type="button" onClick={() => setModalOpen(false)}>انصراف</button><button className="button button-primary" type="submit" disabled={isPending}><Save size={15}/>{isPending ? "در حال ذخیره..." : "ذخیره پرونده"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
