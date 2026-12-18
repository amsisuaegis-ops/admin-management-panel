export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import UsersManager from "@/components/users/users-manager";
import { createClient } from "@/lib/supabase/server";

export default async function UsersPage() {
  const supabase = await createClient();
  const access = await supabase.rpc("has_permission", { required_permission: "users.read" });

  if (access.error || access.data !== true) {
    return (
      <AdminShell activeSection="کاربران">
        <UsersManager users={[]} stats={{ total: 0, active: 0, inactive: 0 }} canReadRoles={false}
          loadError={access.error ? "بررسی مجوز مشاهده کاربران انجام نشد." : "شما مجوز مشاهده فهرست کاربران را ندارید."} />
      </AdminShell>
    );
  }

  const [usersResult, activeCountResult, inactiveCountResult, rolePermissionResult] = await Promise.all([
    supabase.from("profiles").select("id,email,display_name,is_active,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", false),
    supabase.rpc("has_permission", { required_permission: "users.roles.read" })
  ]);

  const canReadRoles = !rolePermissionResult.error && rolePermissionResult.data === true;
  const rolesByUser = new Map<string, string[]>();
  let roleLoadFailed = false;
  if (canReadRoles) {
    const [assignmentsResult, rolesResult] = await Promise.all([
      supabase.from("app_user_roles").select("user_id,role_id"),
      supabase.from("app_roles").select("id,name")
    ]);
    roleLoadFailed = Boolean(assignmentsResult.error || rolesResult.error);
    const roleNames = new Map((rolesResult.data ?? []).map((role) => [role.id, role.name]));
    for (const assignment of assignmentsResult.data ?? []) {
      const roleName = roleNames.get(assignment.role_id);
      if (!roleName) continue;
      const current = rolesByUser.get(assignment.user_id) ?? [];
      current.push(roleName);
      rolesByUser.set(assignment.user_id, current);
    }
  }

  const users = (usersResult.data ?? []).map((profile) => ({
    id: profile.id,
    name: profile.display_name ?? "",
    email: profile.email ?? "",
    active: profile.is_active,
    joined: new Intl.DateTimeFormat("fa-IR", { dateStyle: "short" }).format(new Date(profile.created_at)),
    roles: rolesByUser.get(profile.id) ?? []
  }));

  const loadError = usersResult.error || activeCountResult.error || inactiveCountResult.error
    ? "دریافت اطلاعات کاربران انجام نشد. اتصال پایگاه داده و مجوز users.read را بررسی کنید."
    : roleLoadFailed
      ? "فهرست کاربران دریافت شد، اما خواندن نقش‌های آن‌ها ممکن نشد."
      : null;

  return (
    <AdminShell activeSection="کاربران">
      <UsersManager users={users} stats={{
        total: usersResult.count ?? 0,
        active: activeCountResult.count ?? 0,
        inactive: inactiveCountResult.count ?? 0
      }} canReadRoles={canReadRoles} loadError={loadError} />
    </AdminShell>
  );
}
