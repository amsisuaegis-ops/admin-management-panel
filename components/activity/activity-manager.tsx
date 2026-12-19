"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity, AlertCircle, PlusCircle, Pencil, RefreshCw, Search, Trash2 } from "lucide-react";
import type { Json, Tables } from "@/lib/supabase/database.types";
import styles from "./activity-manager.module.css";

type AuditEntry = Pick<
  Tables<"audit_logs">,
  "id" | "action" | "actor_user_id" | "created_at" | "metadata" | "resource_id" | "resource_type"
>;

const actionLabels: Record<string, string> = {
  insert: "ایجاد",
  update: "ویرایش",
  delete: "حذف"
};

const resourceLabels: Record<string, string> = {
  students: "هنرجو",
  terms: "ترم",
  sports_styles: "سبک ورزشی",
  training_programs: "برنامه تمرینی",
  training_exercises: "تمرین",
  training_exercise_completions: "ثبت انجام تمرین",
  classes: "کلاس",
  class_sessions: "جلسه",
  class_students: "عضویت کلاس",
  announcements: "اعلان"
};

function changedFields(metadata: Json): string[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
  const value = metadata.changed_fields;
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function ActivityManager({ entries, loadError }: { entries: AuditEntry[]; loadError: string | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const [resource, setResource] = useState("all");
  const [isPending, startTransition] = useTransition();

  const resources = useMemo(
    () => [...new Set(entries.map((entry) => entry.resource_type))].sort(),
    [entries]
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return entries.filter((entry) => {
      const searchable = [
        actionLabels[entry.action] ?? entry.action,
        resourceLabels[entry.resource_type] ?? entry.resource_type,
        entry.resource_id ?? "",
        entry.actor_user_id ?? "",
        ...changedFields(entry.metadata)
      ].join(" ").toLocaleLowerCase("fa");
      return (!normalized || searchable.includes(normalized))
        && (action === "all" || entry.action === action)
        && (resource === "all" || entry.resource_type === resource);
    });
  }, [action, entries, query, resource]);

  const created = entries.filter((entry) => entry.action === "insert").length;
  const updated = entries.filter((entry) => entry.action === "update").length;
  const deleted = entries.filter((entry) => entry.action === "delete").length;

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <div className={styles.eyebrow}><Activity size={14} /> گزارش ممیزی و رویدادهای مدیریتی</div>
          <h1>سوابق فعالیت‌ها</h1>
          <p>رویدادهای ثبت‌شده در پایگاه داده؛ اطلاعات شخصی و مقادیر حساس در این گزارش نمایش داده نمی‌شوند.</p>
        </div>
        <button className={styles.refresh} type="button" disabled={isPending} onClick={() => startTransition(() => router.refresh())}>
          <RefreshCw size={15} className={isPending ? styles.spinning : undefined} />
          تازه‌سازی
        </button>
      </div>

      {loadError && <div className={styles.alert} role="alert"><AlertCircle size={16} />{loadError}</div>}

      <div className={styles.stats} aria-label="خلاصه صد رویداد اخیر">
        <article><span>رویدادهای اخیر</span><strong>{entries.length.toLocaleString("fa-IR")}</strong><small>حداکثر ۱۰۰ مورد آخر</small></article>
        <article><span>ایجاد</span><strong>{created.toLocaleString("fa-IR")}</strong><small><PlusCircle size={12} /> عملیات ثبت‌شده</small></article>
        <article><span>ویرایش</span><strong>{updated.toLocaleString("fa-IR")}</strong><small><Pencil size={12} /> عملیات ثبت‌شده</small></article>
        <article><span>حذف</span><strong>{deleted.toLocaleString("fa-IR")}</strong><small><Trash2 size={12} /> عملیات ثبت‌شده</small></article>
      </div>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <div><h2>فهرست رویدادها</h2><p>{filtered.length.toLocaleString("fa-IR")} مورد از {entries.length.toLocaleString("fa-IR")} رویداد</p></div>
          <div className={styles.filters}>
            <label className={styles.search}>
              <Search size={15} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی رویداد..." aria-label="جستجوی رویدادها" />
            </label>
            <label className={styles.selectLabel}>
              <span>عملیات</span>
              <select value={action} onChange={(event) => setAction(event.target.value)} aria-label="فیلتر نوع عملیات">
                <option value="all">همه عملیات</option>
                <option value="insert">ایجاد</option>
                <option value="update">ویرایش</option>
                <option value="delete">حذف</option>
              </select>
            </label>
            <label className={styles.selectLabel}>
              <span>بخش</span>
              <select value={resource} onChange={(event) => setResource(event.target.value)} aria-label="فیلتر بخش">
                <option value="all">همه بخش‌ها</option>
                {resources.map((item) => <option value={item} key={item}>{resourceLabels[item] ?? item}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>عملیات</th><th>بخش</th><th>شناسه رکورد</th><th>کاربر اجراکننده</th><th>فیلدهای تغییرکرده</th><th>زمان</th></tr></thead>
            <tbody>
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td><span className={`${styles.action} ${styles[entry.action] ?? ""}`}>{actionLabels[entry.action] ?? entry.action}</span></td>
                  <td>{resourceLabels[entry.resource_type] ?? entry.resource_type}</td>
                  <td><code title={entry.resource_id ?? undefined}>{entry.resource_id ? entry.resource_id.slice(0, 12) : "—"}</code></td>
                  <td><code title={entry.actor_user_id ?? undefined}>{entry.actor_user_id ? entry.actor_user_id.slice(0, 8) : "سیستم / نامشخص"}</code></td>
                  <td><div className={styles.fields}>{changedFields(entry.metadata).length ? changedFields(entry.metadata).map((field) => <span key={field}>{field}</span>) : "—"}</div></td>
                  <td className={styles.date}>{formatDate(entry.created_at)}</td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={6} className={styles.empty}>{loadError ? "دریافت سوابق ممکن نشد." : entries.length ? "رویدادی با این فیلترها پیدا نشد." : "هنوز رویدادی ثبت نشده است. پس از فعال‌شدن ثبت ممیزی، عملیات ثبت‌شده در این بخش نمایش داده می‌شوند."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className={styles.footer}>فقط ۱۰۰ رویداد آخر نمایش داده می‌شود. مشاهده سوابق نیازمند مجوز audit.read است.</div>
      </section>
    </div>
  );
}
