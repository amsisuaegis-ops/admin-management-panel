"use client";

import { useMemo, useState } from "react";
import { ShieldCheck, Shield, UserCog, Eye, Search, LockKeyhole, Check, X, Plus, MoreHorizontal } from "lucide-react";
import AdminShell from "@/components/layout/admin-shell";

type Permission = { label: string; description: string; enabled: boolean };
type Role = { id: string; name: string; description: string; users: number; tone: string; icon: "shield" | "admin" | "eye"; permissions: Permission[] };

const roles: Role[] = [
  { id: "owner", name: "مدیر کل", description: "دسترسی کامل به تمام بخش‌های سامانه", users: 2, tone: "violet", icon: "shield", permissions: [
    { label: "داشبورد و گزارش‌ها", description: "مشاهده شاخص‌ها و گزارش‌های مدیریتی", enabled: true },
    { label: "مدیریت کاربران", description: "مشاهده و مدیریت حساب‌های کاربری", enabled: true },
    { label: "نقش‌ها و دسترسی‌ها", description: "مدیریت نقش‌ها و سیاست‌های دسترسی", enabled: true },
    { label: "پروژه‌ها و سفارش‌ها", description: "مدیریت چرخه پروژه و سفارش", enabled: true },
    { label: "مالی و پرداخت‌ها", description: "مشاهده و مدیریت اطلاعات مالی", enabled: true },
    { label: "تنظیمات سامانه", description: "تغییر تنظیمات عمومی و امنیتی", enabled: true }
  ]},
  { id: "operator", name: "مدیر عملیات", description: "مدیریت کاربران و فرایندهای روزمره", users: 5, tone: "blue", icon: "admin", permissions: [
    { label: "داشبورد و گزارش‌ها", description: "مشاهده شاخص‌ها و گزارش‌های مدیریتی", enabled: true },
    { label: "مدیریت کاربران", description: "مشاهده و مدیریت حساب‌های کاربری", enabled: true },
    { label: "نقش‌ها و دسترسی‌ها", description: "مدیریت نقش‌ها و سیاست‌های دسترسی", enabled: false },
    { label: "پروژه‌ها و سفارش‌ها", description: "مدیریت چرخه پروژه و سفارش", enabled: true },
    { label: "مالی و پرداخت‌ها", description: "مشاهده و مدیریت اطلاعات مالی", enabled: false },
    { label: "تنظیمات سامانه", description: "تغییر تنظیمات عمومی و امنیتی", enabled: false }
  ]},
  { id: "analyst", name: "تحلیل‌گر", description: "دسترسی مشاهده‌ای به گزارش‌ها و داده‌ها", users: 8, tone: "green", icon: "eye", permissions: [
    { label: "داشبورد و گزارش‌ها", description: "مشاهده شاخص‌ها و گزارش‌های مدیریتی", enabled: true },
    { label: "مدیریت کاربران", description: "مشاهده و مدیریت حساب‌های کاربری", enabled: false },
    { label: "نقش‌ها و دسترسی‌ها", description: "مدیریت نقش‌ها و سیاست‌های دسترسی", enabled: false },
    { label: "پروژه‌ها و سفارش‌ها", description: "مدیریت چرخه پروژه و سفارش", enabled: false },
    { label: "مالی و پرداخت‌ها", description: "مشاهده و مدیریت اطلاعات مالی", enabled: true },
    { label: "تنظیمات سامانه", description: "تغییر تنظیمات عمومی و امنیتی", enabled: false }
  ]},
  { id: "support", name: "پشتیبانی", description: "رسیدگی به درخواست‌ها و اطلاعات پایه", users: 12, tone: "orange", icon: "admin", permissions: [
    { label: "داشبورد و گزارش‌ها", description: "مشاهده شاخص‌ها و گزارش‌های مدیریتی", enabled: true },
    { label: "مدیریت کاربران", description: "مشاهده و مدیریت حساب‌های کاربری", enabled: true },
    { label: "نقش‌ها و دسترسی‌ها", description: "مدیریت نقش‌ها و سیاست‌های دسترسی", enabled: false },
    { label: "پروژه‌ها و سفارش‌ها", description: "مدیریت چرخه پروژه و سفارش", enabled: false },
    { label: "مالی و پرداخت‌ها", description: "مشاهده و مدیریت اطلاعات مالی", enabled: false },
    { label: "تنظیمات سامانه", description: "تغییر تنظیمات عمومی و امنیتی", enabled: false }
  ]}
];

function RoleIcon({ role }: { role: Role }) {
  if (role.icon === "eye") return <Eye size={19}/>;
  if (role.icon === "admin") return <UserCog size={19}/>;
  return <Shield size={19}/>;
}

export default function RolesPage() {
  const [selectedId, setSelectedId] = useState("owner");
  const [query, setQuery] = useState("");
  const filteredRoles = useMemo(() => roles.filter((role) => `${role.name} ${role.description}`.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"))), [query]);
  const selectedRole = roles.find((role) => role.id === selectedId) ?? roles[0];
  const enabledCount = selectedRole.permissions.filter((permission) => permission.enabled).length;

  return (
    <AdminShell activeSection="نقش‌ها و دسترسی‌ها">
      <div className="content">
        <div className="module-heading">
          <div><div className="eyebrow"><span className="live-dot"/> کنترل دسترسی مبتنی بر نقش</div><h1>نقش‌ها و دسترسی‌ها</h1><p>ساختار نقش‌ها و سطح دسترسی نمونه را بررسی کنید.</p></div>
          <button className="button button-primary" type="button" disabled title="تعریف نقش پس از اتصال سرویس مجوزها فعال می‌شود"><Plus size={16}/> نقش جدید</button>
        </div>
        <div className="role-notice"><LockKeyhole size={16}/><span>این صفحه نمایشی است؛ هیچ‌یک از این مجوزها هنوز روی API یا داده واقعی اعمال نمی‌شوند.</span></div>
        <div className="role-layout">
          <section className="panel role-list-panel">
            <div className="role-list-heading"><div><h3>نقش‌های تعریف‌شده</h3><p>{roles.length} نقش نمونه</p></div><label className="role-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی نقش..." aria-label="جستجوی نقش"/></label></div>
            <div className="role-list">
              {filteredRoles.map((role) => <button key={role.id} type="button" className={`role-item ${selectedId === role.id ? "selected" : ""}`} onClick={() => setSelectedId(role.id)} aria-pressed={selectedId === role.id}>
                <span className={`role-icon ${role.tone}`}><RoleIcon role={role}/></span><span className="role-copy"><strong>{role.name}</strong><small>{role.description}</small><em>{role.users.toLocaleString("fa")} عضو</em></span><MoreHorizontal size={17} className="role-more"/>
              </button>)}
              {filteredRoles.length === 0 && <p className="role-no-results">نقشی با این عنوان پیدا نشد.</p>}
            </div>
          </section>
          <section className="panel permission-panel">
            <div className="permission-heading"><div><div className={`role-icon large ${selectedRole.tone}`}><RoleIcon role={selectedRole}/></div><div><h3>{selectedRole.name}</h3><p>{selectedRole.description}</p></div></div><span className="permission-count">{enabledCount} از {selectedRole.permissions.length} دسترسی</span></div>
            <div className="permission-subhead"><strong>دسترسی‌های این نقش</strong><span>نمایش فقط‌خواندنی</span></div>
            <div className="permission-list">
              {selectedRole.permissions.map((permission) => <div className="permission-row" key={permission.label}><div><strong>{permission.label}</strong><small>{permission.description}</small></div><span className={`permission-state ${permission.enabled ? "allowed" : "denied"}`}>{permission.enabled ? <><Check size={13}/> مجاز</> : <><X size={13}/> بدون دسترسی</>}</span></div>)}
            </div>
            <div className="permission-footer"><ShieldCheck size={15}/><span>برای اعمال واقعی مجوزها، کنترل سمت سرور و آزمون‌های دسترسی لازم است.</span></div>
          </section>
        </div>
        <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>داده‌های این صفحه آزمایشی هستند.</span></footer>
      </div>
    </AdminShell>
  );
}
