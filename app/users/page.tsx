export const dynamic = "force-dynamic";

import UsersManager from "@/components/users/users-manager";
import { createClient } from "@/lib/supabase/server";

export default async function UsersPage() {
  const supabase = await createClient();
  const [usersResult, activeCountResult, inactiveCountResult, rolePermissionResult] = await Promise.all([
    supabase.from("profiles").select("id,email,display_name,is_active,created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("is_active", false),
    supabase.rpc("has_permission", { required_permission: "users.roles.read" })
  ]);

  const canReadRoles = !rolePermissionResult.error && rolePermissionResult.data === true;
  const [assignmentsResult, rolesResult] = canReadRoles
    ? await Promise.all([
        supabase.from("app_user_roles").select("user_id,role_id"),
        supabase.from("app_roles").select("id,name")
      ])
    : [{ data: [], error: null }, { data: [], error: null }];

  const roleNames = new Map((rolesResult.data ?? []).map((role) => [role.id, role.name]));
  const rolesByUser = new Map<string, string[]>();
  for (const assignment of assignmentsResult.data ?? []) {
    const roleName = roleNames.get(assignment.role_id);
    if (!roleName) continue;
    const currentRoles = rolesByUser.get(assignment.user_id) ?? [];
    currentRoles.push(roleName);
    rolesByUser.set(assignment.user_id, currentRoles);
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
    ? "دریافت اطلاعات کاربران انجام نشد. اتصال Supabase و مجوز users.read را بررسی کنید."
    : assignmentsResult.error || rolesResult.error
      ? "فهرست کاربران دریافت شد، اما خواندن نقش‌های آن‌ها ممکن نشد."
      : null;

  return (
    <UsersManager
      users={users}
      stats={{
        total: usersResult.data?.length === 100 ? Math.max(usersResult.count ?? 0, 100) : usersResult.count ?? 0,
        active: activeCountResult.count ?? 0,
        inactive: inactiveCountResult.count ?? 0
      }}
      canReadRoles={canReadRoles}
      loadError={loadError}
    />
  );
}
