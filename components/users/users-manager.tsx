"use client";

import { useMemo, useState } from "react";
import { Clock3, Download, Search, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import AdminShell from "@/components/layout/admin-shell";

type UserRecord = { id: string; name: string; email: string; joined: string; active: boolean; roles: string[] };
type UserStats = { total: number; active: number; inactive: number };

export default function UsersManager({ users, stats, canReadRoles, loadError }: {
  users: UserRecord[]; stats: UserStats; canReadRoles: boolean; loadError: string | null;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"همه" | "فعال" | "غیرفعال">("همه");
  const filtered = useMemo(() => users.filter((user) => {
    const searchable = `${user.name} ${user.email} ${user.id} ${user.roles.join(" ")}`.toLocaleLowerCase("fa");
    return searchable.includes(query.trim().toLocaleLowerCase("fa")) &&
      (status === "همه" || (status === "فعال" ? user.active : !user.active));
  }), [users, query, status]);

  return (
    <AdminShell activeSection="کاربران">
      <div className="content">
        <div className="module-heading">
          <div><div className="eyebrow"><span className="live-dot"/> مدیریت دسترسی و حساب‌ها</div><h1>کاربران</h1><p>فهرست حساب‌های ثبت‌شده در سامانه و وضعیت دسترسی آن‌ها.</p></div>
          <div className="welcome-actions">
            <button className="button button-light" type="button" disabled title="خروجی در مرحله بعد اضافه می‌شود"><Download size={16}/> خروجی</button>
            <button className="button button-primary" type="button" disabled title="دعوت امن کاربر در مرحله بعد پیاده‌سازی می‌شود"><UserPlus size={16}/> دعوت کاربر</button>
          </div>
        </div>
        {loadError ? <div className="role-notice" role="status">{loadError}</div> : null}
        <div className="metrics-grid user-stats">
          <article className="metric-card"><div className="metric-top"><div className="metric-icon violet"><Users size={19}/></div></div><p className="metric-label">کل حساب‌ها</p><div className="metric-value">{stats.total.toLocaleString("fa")}</div><div className="metric-foot">ثبت‌شده در سامانه</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon green"><UserCheck size={19}/></div></div><p className="metric-label">حساب‌های فعال</p><div className="metric-value">{stats.active.toLocaleString("fa")}</div><div className="metric-foot">دارای وضعیت فعال</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon orange"><Clock3 size={19}/></div></div><p className="metric-label">غیرفعال</p><div className="metric-value">{stats.inactive.toLocaleString("fa")}</div><div className="metric-foot">غیرفعال‌شده در سامانه</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon blue"><UserX size={19}/></div></div><p className="metric-label">نمایش در این صفحه</p><div className="metric-value">{users.length.toLocaleString("fa")}</div><div className="metric-foot">حداکثر ۱۰۰ حساب اخیر</div></article>
        </div>
        <section className="panel users-panel">
          <div className="users-toolbar">
            <div><h3>فهرست کاربران</h3><p>اطلاعات زنده از پایگاه داده</p></div>
            <div className="users-filters">
              <label className="users-search"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو نام، ایمیل یا شناسه..." aria-label="جستجوی کاربران"/></label>
              <select className="users-status-filter" value={status} onChange={(event) => setStatus(event.target.value as "همه" | "فعال" | "غیرفعال")} aria-label="فیلتر وضعیت"><option>همه</option><option>فعال</option><option>غیرفعال</option></select>
            </div>
          </div>
          <div className="table-wrap"><table className="users-table"><thead><tr><th>کاربر</th><th>شناسه</th><th>نقش‌ها</th><th>تاریخ ایجاد</th><th>وضعیت</th></tr></thead><tbody>
            {filtered.length ? filtered.map((user) => <tr key={user.id}>
              <td><div className="person-cell"><div className="person-avatar lavender">{user.name.trim().slice(0, 2) || "؟"}</div><div className="user-identity"><strong>{user.name || "بدون نام"}</strong><small>{user.email || "ایمیل ثبت نشده"}</small></div></div></td>
              <td className="user-id">{user.id.slice(0, 8)}…</td>
              <td>{canReadRoles ? (user.roles.length ? user.roles.join("، ") : "بدون نقش") : "محدود"}</td>
              <td className="time-cell">{user.joined}</td>
              <td><span className={`status-pill ${user.active ? "status-done" : "status-blocked"}`}>{user.active ? "فعال" : "غیرفعال"}</span></td>
            </tr>) : <tr><td colSpan={5} className="empty-search">{loadError ? "اطلاعاتی برای نمایش در دسترس نیست." : query || status !== "همه" ? "کاربری با این مشخصات پیدا نشد." : "هنوز حساب کاربری‌ای در سامانه ثبت نشده است."}</td></tr>}
          </tbody></table></div>
          <div className="users-table-footer"><span>{filtered.length.toLocaleString("fa")} مورد از {users.length.toLocaleString("fa")} حساب بارگذاری‌شده</span><span>حداکثر ۱۰۰ مورد اخیر</span></div>
        </section>
        <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>منبع: پروفایل‌های واقعی Supabase</span></footer>
      </div>
    </AdminShell>
  );
}
