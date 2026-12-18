"use client";

import { useMemo, useState } from "react";
import { Check, Eye, LockKeyhole, Search, Shield, ShieldCheck, UserCog } from "lucide-react";
import AdminShell from "@/components/layout/admin-shell";

type Permission = { id: string; key: string; module: string; description: string };
type Role = { id: string; code: string; name: string; description: string | null; isSystem: boolean; permissions: Permission[] };

function RoleIcon({ code }: { code: string }) {
  if (code === "super_admin" || code === "admin") return <Shield size={19}/>;
  if (code === "analyst" || code === "viewer") return <Eye size={19}/>;
  return <UserCog size={19}/>;
}

export default function RolesManager({ roles, loadError }: { roles: Role[]; loadError: string | null }) {
  const [selectedId, setSelectedId] = useState(roles[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const filteredRoles = useMemo(
    () => roles.filter((role) => `${role.name} ${role.code} ${role.description ?? ""}`.toLocaleLowerCase("fa").includes(query.trim().toLocaleLowerCase("fa"))),
    [roles, query]
  );
  const selectedRole = filteredRoles.find((role) => role.id === selectedId) ?? filteredRoles[0] ?? null;

  return (
    <AdminShell activeSection="نقش‌ها و دسترسی‌ها">
      <div className="content">
        <div className="module-heading">
          <div><div className="eyebrow"><span className="live-dot"/> کنترل دسترسی مبتنی بر نقش</div><h1>نقش‌ها و دسترسی‌ها</h1><p>نقش‌ها و مجوزهای ثبت‌شده در پایگاه داده را مشاهده کنید.</p></div>
          <span className="permission-count">{roles.length.toLocaleString("fa")} نقش ثبت‌شده</span>
        </div>
        {loadError ? <div className="role-notice" role="status"><LockKeyhole size={16}/><span>{loadError}</span></div> : null}
        <div className="role-layout">
          <section className="panel role-list-panel">
            <div className="role-list-heading"><div><h3>نقش‌های سامانه</h3><p>{roles.length.toLocaleString("fa")} نقش واقعی</p></div><label className="role-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی نقش..." aria-label="جستجوی نقش"/></label></div>
            <div className="role-list">
              {filteredRoles.map((role, index) => <button key={role.id} type="button" className={`role-item ${selectedRole?.id === role.id ? "selected" : ""}`} onClick={() => setSelectedId(role.id)} aria-pressed={selectedRole?.id === role.id}>
                <span className={`role-icon ${["violet", "blue", "green", "orange"][index % 4]}`}><RoleIcon code={role.code}/></span>
                <span className="role-copy"><strong>{role.name}</strong><small>{role.description || role.code}</small><em>{role.isSystem ? "نقش سیستمی" : "نقش سفارشی"} · {role.permissions.length.toLocaleString("fa")} مجوز</em></span>
              </button>)}
              {filteredRoles.length === 0 ? <p className="role-no-results">{loadError ? "اطلاعات نقش‌ها در دسترس نیست." : "نقشی با این مشخصات پیدا نشد."}</p> : null}
            </div>
          </section>
          <section className="panel permission-panel">
            {selectedRole ? <>
              <div className="permission-heading"><div><div className="role-icon large violet"><RoleIcon code={selectedRole.code}/></div><div><h3>{selectedRole.name}</h3><p>{selectedRole.description || selectedRole.code}</p></div></div><span className="permission-count">{selectedRole.permissions.length.toLocaleString("fa")} مجوز</span></div>
              <div className="permission-subhead"><strong>مجوزهای تخصیص‌یافته</strong><span>داده زنده · فقط‌خواندنی</span></div>
              <div className="permission-list">
                {selectedRole.permissions.map((permission) => <div className="permission-row" key={permission.id}><div><strong>{permission.description}</strong><small>{permission.key} · {permission.module}</small></div><span className="permission-state allowed"><Check size={13}/> مجاز</span></div>)}
                {selectedRole.permissions.length === 0 ? <p className="role-no-results">برای این نقش مجوزی ثبت نشده است.</p> : null}
              </div>
              <div className="permission-footer"><ShieldCheck size={15}/><span>مجوزها از جدول‌های RBAC پایگاه داده خوانده می‌شوند؛ تغییر آن‌ها در این مرحله غیرفعال است.</span></div>
            </> : <div className="role-no-results">{loadError ? "جزئیات نقش قابل دریافت نیست." : "نقشی برای نمایش وجود ندارد."}</div>}
          </section>
        </div>
        <footer className="page-footer"><span>© ۱۴۰۵ نُوا پنل · تمامی حقوق محفوظ است.</span><span>منبع: پایگاه داده سامانه</span></footer>
      </div>
    </AdminShell>
  );
}
