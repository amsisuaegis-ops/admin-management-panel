export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import ActivityManager from "@/components/activity/activity-manager";
import { createClient } from "@/lib/supabase/server";

export default async function ActivityPage() {
  const supabase = await createClient();
  const access = await supabase.rpc("has_permission", { required_permission: "audit.read" });

  if (access.error || access.data !== true) {
    return (
      <AdminShell activeSection="فعالیت‌ها">
        <div className="content">
          <section className="panel" role="alert">
            <h1>دسترسی به سوابق فعالیت‌ها</h1>
            <p>{access.error ? "بررسی مجوز گزارش ممیزی انجام نشد." : "برای مشاهده سوابق ممیزی، مجوز audit.read لازم است."}</p>
          </section>
        </div>
      </AdminShell>
    );
  }

  const { data, error } = await supabase
    .from("audit_logs")
    .select("id,action,actor_user_id,created_at,metadata,resource_id,resource_type")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <AdminShell activeSection="فعالیت‌ها">
      <div className="content">
        <ActivityManager
          entries={data ?? []}
          loadError={error ? "دریافت سوابق ممیزی انجام نشد. اتصال پایگاه داده و سیاست audit_logs را بررسی کنید." : null}
        />
      </div>
    </AdminShell>
  );
}
