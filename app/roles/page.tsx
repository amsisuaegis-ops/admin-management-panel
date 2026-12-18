export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import RolesManager from "@/components/roles/roles-manager";
import { createClient } from "@/lib/supabase/server";

export default async function RolesPage() {
  const supabase = await createClient();
  const access = await supabase.rpc("has_permission", { required_permission: "roles.read" });

  if (access.error || access.data !== true) {
    return (
      <AdminShell activeSection="نقش‌ها و دسترسی‌ها">
        <RolesManager roles={[]} loadError={access.error
          ? "بررسی مجوز مشاهده نقش‌ها انجام نشد."
          : "شما مجوز مشاهده نقش‌ها و دسترسی‌ها را ندارید."} />
      </AdminShell>
    );
  }

  const [rolesResult, permissionsResult, assignmentsResult] = await Promise.all([
    supabase.from("app_roles").select("id,code,name,description,is_system").order("name"),
    supabase.from("app_permissions").select("id,permission_key,module,description").order("module").order("permission_key"),
    supabase.from("app_role_permissions").select("role_id,permission_id")
  ]);

  const loadError = rolesResult.error || permissionsResult.error || assignmentsResult.error
    ? "دریافت نقش‌ها و مجوزها از پایگاه داده انجام نشد. اتصال و سیاست‌های دسترسی را بررسی کنید."
    : null;

  const permissionsById = new Map((permissionsResult.data ?? []).map((permission) => [permission.id, {
    id: permission.id,
    key: permission.permission_key,
    module: permission.module,
    description: permission.description
  }]));
  const permissionIdsByRole = new Map<string, string[]>();
  for (const assignment of assignmentsResult.data ?? []) {
    const current = permissionIdsByRole.get(assignment.role_id) ?? [];
    current.push(assignment.permission_id);
    permissionIdsByRole.set(assignment.role_id, current);
  }

  const roles = (rolesResult.data ?? []).map((role) => ({
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    isSystem: role.is_system,
    permissions: (permissionIdsByRole.get(role.id) ?? [])
      .map((permissionId) => permissionsById.get(permissionId))
      .filter((permission): permission is NonNullable<typeof permission> => Boolean(permission))
  }));

  return (
    <AdminShell activeSection="نقش‌ها و دسترسی‌ها">
      <RolesManager roles={roles} loadError={loadError} />
    </AdminShell>
  );
}
