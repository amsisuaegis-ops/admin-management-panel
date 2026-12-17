"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus, Download, MoreHorizontal, Users, UserCheck, UserX, Clock3 } from "lucide-react";
import AdminShell from "@/components/layout/admin-shell";
import FormSelect from "@/components/shared/form-select";

type UserStatus = "فعال" | "در انتظار" | "مسدود";
type UserRecord = { id: string; name: string; email: string; role: string; joined: string; status: UserStatus; initials: string; tone: string };

const sampleUsers: UserRecord[] = [
  { id: "USR-1024", name: "محمد احمدی", email: "m.ahmadi@example.com", role: "مدیر", joined: "۱۴۰۵/۰۹/۲۸", status: "فعال", initials: "م‌ا", tone: "lavender" },
  { id: "USR-1023", name: "سارا محمدی", email: "s.mohammadi@example.com", role: "کارشناس", joined: "۱۴۰۵/۰۹/۲۷", status: "فعال", initials: "س‌م", tone: "mint" },
  { id: "USR-1022", name: "علی کریمی", email: "a.karimi@example.com", role: "کاربر", joined: "۱۴۰۵/۰۹/۲۶", status: "در انتظار", initials: "ع‌ک", tone: "peach" },
  { id: "USR-1021", name: "نگار رضایی", email: "n.rezaei@example.com", role: "کارشناس", joined: "۱۴۰۵/۰۹/۲۴", status: "فعال", initials: "ن‌ر", tone: "sky" },
  { id: "USR-1020", name: "رضا موسوی", email: "r.mousavi@example.com", role: "کاربر", joined: "۱۴۰۵/۰۹/۲۲", status: "مسدود", initials: "ر‌م", tone: "peach" },
  { id: "USR-1019", name: "مریم حسینی", email: "m.hosseini@example.com", role: "کاربر", joined: "۱۴۰۵/۰۹/۲۰", status: "فعال", initials: "م‌ح", tone: "mint" }
];

export default function UsersPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"همه" | UserStatus>("همه");
  const filtered = useMemo(() => sampleUsers.filter((user) => {
    const matchesQuery = `${user.name} ${user.email} ${user.id} ${user.role}`.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"));
    return matchesQuery && (status === "همه" || user.status === status);
  }), [query, status]);

  return (
    <AdminShell activeSection="کاربران">
      <div className="content">
        <div className="module-heading">
          <div><div className="eyebrow"><span className="live-dot"/> مدیریت دسترسی و حساب‌ها</div><h1>کاربران</h1><p>حساب‌های کاربری، نقش‌ها و وضعیت عضویت را از این بخش مدیریت کنید.</p></div>
          <div className="welcome-actions"><button className="button button-light" type="button" disabled title="خروجی در نسخه بعدی فعال می‌شود"><Download size={16}/> خروجی</button><button className="button button-primary" type="button" disabled title="اتصال به سامانه کاربران هنوز پیاده‌سازی نشده است"><UserPlus size={16}/> افزودن کاربر</button></div>
        </div>

        <div className="metrics-grid user-stats">
          <article className="metric-card"><div className="metric-top"><div className="metric-icon violet"><Users size={19}/></div></div><p className="metric-label">کل کاربران نمونه</p><div className="metric-value">۱٬۲۸۴</div><div className="metric-foot">آمار نمایشی</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon green"><UserCheck size={19}/></div></div><p className="metric-label">کاربران فعال</p><div className="metric-value">۱٬۱۹۶</div><div className="metric-foot">۹۳٫۱٪ از کل کاربران</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon orange"><Clock3 size={19}/></div></div><p className="metric-label">در انتظار تأیید</p><div className="metric-value">۶۲</div><div className="metric-foot">نیازمند بررسی</div></article>
          <article className="metric-card"><div className="metric-top"><div className="metric-icon blue"><UserX size={19}/></div></div><p className="metric-label">مسدودشده</p><div className="metric-value">۲۶</div><div className="metric-foot">آمار نمایشی</div></article>
        </div>

        <section className="panel users-panel">
          <div className="users-toolbar">
            <div><h3>فهرست کاربران</h3><p>نمایش داده‌های نمونه؛ هنوز به پایگاه داده متصل نیست.</p></div>
            <div className="users-filters">
              <label className="users-search"><Search size={16}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو نام، ایمیل یا شناسه..." aria-label="جستجوی کاربران"/></label>
              <FormSelect className="users-status-filter" value={status} onValueChange={(value) => setStatus(value as "همه" | UserStatus)} ariaLabel="فیلتر وضعیت" options={[{ value: "همه", label: "همه" }, { value: "فعال", label: "فعال" }, { value: "در انتظار", label: "در انتظار" }, { value: "مسدود", label: "مسدود" }]} />
            </div>
          </div>
          <div className="table-wrap"><table className="users-table"><thead><tr><th>کاربر</th><th>شناسه</th><th>نقش</th><th>تاریخ عضویت</th><th>وضعیت</th><th>گزینه‌ها</th></tr></thead><tbody>
            {filtered.length ? filtered.map((user) => <tr key={user.id}><td><div className="person-cell"><div className={`person-avatar ${user.tone}`}>{user.initials}</div><div className="user-identity"><strong>{user.name}</strong><small>{user.email}</small></div></div></td><td className="user-id">{user.id}</td><td>{user.role}</td><td className="time-cell">{user.joined}</td><td><span className={`status-pill ${user.status === "فعال" ? "status-done" : user.status === "در انتظار" ? "status-wait" : "status-blocked"}`}>{user.status}</span></td><td><button className="more-button" type="button" aria-label={`گزینه‌های ${user.name}`} disabled title="عملیات کاربر پس از اتصال بک‌اند فعال می‌شود"><MoreHorizontal size={19}/></button></td></tr>) : <tr><td colSpan={6} className="empty-search">کاربری با این مشخصات پیدا نشد.</td></tr>}
          </tbody></table></div>
          <div className="users-table-footer"><span>{filtered.length} مورد از {sampleUsers.length} کاربر نمونه</span><span>صفحه ۱ از ۱</span></div>
        </section>
        <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>داده‌های این صفحه آزمایشی هستند.</span></footer>
      </div>
    </AdminShell>
  );
}
