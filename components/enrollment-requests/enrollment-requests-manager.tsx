"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, FilePlus2, Filter, GraduationCap, Pencil, Phone, RefreshCw, Search, UserRoundCheck, X, XCircle } from "lucide-react";
import {
  convertEnrollmentRequest,
  createEnrollmentRequest,
  updateEnrollmentRequest,
  updateEnrollmentRequestStatus
} from "@/app/enrollment-requests/actions";
import styles from "./enrollment-requests-manager.module.css";

type RequestStatus = "pending" | "reviewing" | "accepted" | "rejected" | "converted";
type EnrollmentRequest = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  preferred_style_id: string | null;
  requested_class_id: string | null;
  notes: string | null;
  status: RequestStatus;
  student_id: string | null;
  created_at: string;
  reviewed_at: string | null;
};
type StyleOption = { id: string; name: string; is_active: boolean };
type ClassOption = { id: string; name: string; capacity: number; status: string };

const statusLabels: Record<RequestStatus, string> = {
  pending: "در انتظار بررسی",
  reviewing: "در حال بررسی",
  accepted: "تأییدشده",
  rejected: "ردشده",
  converted: "تبدیل‌شده به هنرجو"
};

const statusClass: Record<RequestStatus, string> = {
  pending: "pending",
  reviewing: "reviewing",
  accepted: "accepted",
  rejected: "rejected",
  converted: "converted"
};

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function EnrollmentRequestsManager({
  requests,
  styles: styleOptions,
  classes,
  canCreate,
  canReview,
  loadError
}: {
  requests: EnrollmentRequest[];
  styles: StyleOption[];
  classes: ClassOption[];
  canCreate: boolean;
  canReview: boolean;
  loadError: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RequestStatus>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrollmentRequest | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const styleNames = useMemo(() => new Map(styleOptions.map((item) => [item.id, item.name])), [styleOptions]);
  const classNames = useMemo(() => new Map(classes.map((item) => [item.id, item.name])), [classes]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return requests.filter((item) => {
      const searchable = [item.first_name, item.last_name, item.phone, item.email ?? ""]
        .join(" ").toLocaleLowerCase("fa");
      return (!normalized || searchable.includes(normalized))
        && (statusFilter === "all" || item.status === statusFilter);
    });
  }, [query, requests, statusFilter]);

  const counts = {
    pending: requests.filter((item) => item.status === "pending").length,
    reviewing: requests.filter((item) => item.status === "reviewing").length,
    accepted: requests.filter((item) => item.status === "accepted").length,
    converted: requests.filter((item) => item.status === "converted").length
  };

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = editing
        ? await updateEnrollmentRequest(editing.id, formData)
        : await createEnrollmentRequest(formData);
      if (result.error) {
        setError(result.error);
        setMessage("");
        return;
      }
      setModalOpen(false);
      setEditing(null);
      setError("");
      setMessage(result.success ?? "درخواست ثبت شد.");
      router.refresh();
    });
  }

  function changeStatus(item: EnrollmentRequest, next: "pending" | "reviewing" | "accepted" | "rejected") {
    const prompts: Record<typeof next, string> = {
      pending: "درخواست به حالت انتظار بازگردد؟",
      reviewing: "درخواست برای بررسی علامت‌گذاری شود؟",
      accepted: "درخواست تأیید شود؟ پس از آن امکان ساخت پرونده هنرجو فراهم می‌شود.",
      rejected: "درخواست رد شود؟"
    };
    if (!window.confirm(prompts[next])) return;
    startTransition(async () => {
      const result = await updateEnrollmentRequestStatus(item.id, next);
      if (result.error) {
        setError(result.error);
        setMessage("");
        return;
      }
      setMessage(result.success ?? "وضعیت تغییر کرد.");
      setError("");
      router.refresh();
    });
  }

  function convert(item: EnrollmentRequest) {
    if (!window.confirm(`از درخواست «${item.first_name} ${item.last_name}» پرونده هنرجوی فعال ساخته شود؟`)) return;
    startTransition(async () => {
      const result = await convertEnrollmentRequest(item.id);
      if (result.error) {
        setError(result.error);
        setMessage("");
        return;
      }
      setMessage(result.success ?? "پرونده هنرجو ساخته شد.");
      setError("");
      router.refresh();
    });
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <div className={styles.eyebrow}><GraduationCap size={15}/> پذیرش و پیگیری متقاضیان</div>
          <h1>درخواست‌های ثبت‌نام</h1>
          <p>درخواست را ثبت کنید، بررسی کنید و پس از تأیید به پرونده هنرجو تبدیل کنید.</p>
        </div>
        {canCreate && <button className={styles.primaryButton} type="button" onClick={() => { setEditing(null); setModalOpen(true); setError(""); setMessage(""); }}>
          <FilePlus2 size={16}/> ثبت درخواست
        </button>}
      </header>

      {message && <div className={styles.success} role="status">{message}</div>}
      {(loadError || error) && <div className={styles.error} role="alert"><XCircle size={16}/>{error || loadError}</div>}

      <section className={styles.metrics} aria-label="خلاصه درخواست‌ها">
        <article><span>کل درخواست‌ها</span><strong>{requests.length.toLocaleString("fa-IR")}</strong><small>حداکثر ۲۰۰ مورد اخیر</small></article>
        <article><span>در انتظار بررسی</span><strong>{counts.pending.toLocaleString("fa-IR")}</strong><small><Clock3 size={12}/> نیازمند اقدام</small></article>
        <article><span>در حال بررسی</span><strong>{counts.reviewing.toLocaleString("fa-IR")}</strong><small>در گردش کار</small></article>
        <article><span>تأییدشده / تبدیل‌شده</span><strong>{(counts.accepted + counts.converted).toLocaleString("fa-IR")}</strong><small>پذیرفته‌شده یا ثبت‌شده</small></article>
      </section>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <div><h2>فهرست متقاضیان</h2><p>{filtered.length.toLocaleString("fa-IR")} مورد از {requests.length.toLocaleString("fa-IR")} درخواست</p></div>
          <div className={styles.filters}>
            <label className={styles.search}><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="نام یا شماره تماس..." aria-label="جستجوی درخواست‌ها"/></label>
            <label className={styles.statusFilter}><Filter size={14}/><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | RequestStatus)} aria-label="فیلتر وضعیت">
              <option value="all">همه وضعیت‌ها</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <button className={styles.refresh} type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())} aria-label="تازه‌سازی فهرست"><RefreshCw size={15}/></button>
          </div>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>متقاضی</th><th>راه ارتباطی</th><th>علاقه‌مندی</th><th>وضعیت</th><th>تاریخ ثبت</th><th>اقدامات</th></tr></thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td><div className={styles.identity}><strong>{item.first_name} {item.last_name}</strong><small>{item.notes || "بدون توضیحات"}</small></div></td>
                  <td><div className={styles.contact}><span><Phone size={12}/><bdi>{item.phone}</bdi></span>{item.email && <small><bdi>{item.email}</bdi></small>}</div></td>
                  <td><div className={styles.interest}><span>{item.preferred_style_id ? styleNames.get(item.preferred_style_id) ?? "سبک ثبت‌شده" : "بدون سبک مشخص"}</span><small>{item.requested_class_id ? classNames.get(item.requested_class_id) ?? "کلاس ثبت‌شده" : "بدون کلاس مشخص"}</small></div></td>
                  <td><span className={`${styles.status} ${styles[statusClass[item.status]]}`}>{statusLabels[item.status]}</span></td>
                  <td className={styles.date}>{dateLabel(item.created_at)}</td>
                  <td>
                    <div className={styles.actions}>
                      {canReview && item.status !== "converted" && <>
                        <button type="button" disabled={pending} onClick={() => { setEditing(item); setModalOpen(true); setError(""); setMessage(""); }}><Pencil size={12}/> ویرایش</button>
                        {item.status === "pending" && <button type="button" disabled={pending} onClick={() => changeStatus(item, "reviewing")}>شروع بررسی</button>}
                        {item.status === "reviewing" && <button type="button" disabled={pending} onClick={() => changeStatus(item, "pending")}>بازگرداندن به انتظار</button>}
                        {item.status !== "accepted" && <button type="button" disabled={pending} onClick={() => changeStatus(item, "accepted")}><Check size={12}/> تأیید</button>}
                        {item.status !== "rejected" && <button type="button" className={styles.rejectButton} disabled={pending} onClick={() => changeStatus(item, "rejected")}>رد</button>}
                        {item.status === "rejected" && <button type="button" disabled={pending} onClick={() => changeStatus(item, "pending")}>بازگشایی</button>}
                        {item.status === "accepted" && <button type="button" className={styles.convertButton} disabled={pending} onClick={() => convert(item)}><UserRoundCheck size={13}/> ساخت پرونده هنرجو</button>}
                      </>}
                      {item.status === "converted" && <span className={styles.convertedLabel}>پرونده ایجاد شد</span>}
                      {!canReview && <span className={styles.readOnly}>فقط مشاهده</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={6} className={styles.empty}>{loadError ? "دریافت درخواست‌ها ممکن نشد." : requests.length ? "درخواستی با این فیلترها پیدا نشد." : "هنوز درخواستی ثبت نشده است. برای شروع، یک درخواست جدید ثبت کنید."}</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className={styles.footer}>تبدیل درخواست به هنرجو به‌صورت تراکنشی انجام می‌شود؛ در صورت تکمیل ظرفیت کلاس، هیچ پرونده ناقصی ساخته نخواهد شد.</footer>
      </section>

      {modalOpen && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setModalOpen(false); }}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="enrollment-form-title">
          <div className={styles.modalHeading}><div><span className={styles.eyebrow}><FilePlus2 size={14}/> {editing ? "ویرایش درخواست" : "ثبت متقاضی جدید"}</span><h2 id="enrollment-form-title">{editing ? "ویرایش اطلاعات درخواست" : "اطلاعات درخواست ثبت‌نام"}</h2></div><button type="button" className={styles.close} onClick={() => setModalOpen(false)} disabled={pending} aria-label="بستن"><X size={18}/></button></div>
          <form onSubmit={submitRequest}>
            <div className={styles.formGrid}>
              <label>نام *<input name="first_name" required maxLength={80} defaultValue={editing?.first_name ?? ""} placeholder="نام متقاضی"/></label>
              <label>نام خانوادگی *<input name="last_name" required maxLength={100} defaultValue={editing?.last_name ?? ""} placeholder="نام خانوادگی"/></label>
              <label>شماره تماس *<input name="phone" required maxLength={24} inputMode="tel" dir="ltr" defaultValue={editing?.phone ?? ""} placeholder="09..."/></label>
              <label>ایمیل<input name="email" type="email" maxLength={254} dir="ltr" defaultValue={editing?.email ?? ""} placeholder="name@example.com"/></label>
              <label>سبک موردعلاقه
                {styleOptions.length ? <select name="preferred_style_id" defaultValue={editing?.preferred_style_id ?? ""}>
                  <option value="">انتخاب نشده</option>
                  {styleOptions.filter((item) => item.is_active || item.id === editing?.preferred_style_id).map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_active ? "" : " · غیرفعال"}</option>)}
                </select> : <><input type="hidden" name="preferred_style_id" value={editing?.preferred_style_id ?? ""}/><span>فهرست سبک‌ها در دسترس نیست؛ مقدار قبلی حفظ می‌شود.</span></>}
              </label>
              <label>کلاس موردنظر
                {classes.length ? <select name="requested_class_id" defaultValue={editing?.requested_class_id ?? ""}>
                  <option value="">انتخاب نشده</option>
                  {classes.filter((item) => item.status === "active" || item.id === editing?.requested_class_id).map((item) => <option key={item.id} value={item.id}>{item.name} · ظرفیت {item.capacity}{item.status === "active" ? "" : " · غیرفعال"}</option>)}
                </select> : <><input type="hidden" name="requested_class_id" value={editing?.requested_class_id ?? ""}/><span>فهرست کلاس‌ها در دسترس نیست؛ مقدار قبلی حفظ می‌شود.</span></>}
              </label>
              <label className={styles.fullWidth}>توضیحات<textarea name="notes" rows={3} maxLength={2000} defaultValue={editing?.notes ?? ""} placeholder="زمان مناسب تماس یا توضیحات متقاضی..."/></label>
            </div>
            <div className={styles.formActions}><button className={styles.cancel} type="button" onClick={() => setModalOpen(false)} disabled={pending}>انصراف</button><button className={styles.primaryButton} type="submit" disabled={pending}>{pending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت درخواست"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
