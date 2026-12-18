export const dynamic = "force-dynamic";

import type { SupabaseClient } from "@supabase/supabase-js";
import AdminShell from "@/components/layout/admin-shell";
import AnnouncementsManager from "@/components/announcements/announcements-manager";
import { createClient } from "@/lib/supabase/server";

export default async function AnnouncementsPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const [{ data, error }, { data: canCreate }, { data: canUpdate }] = await Promise.all([
    db.from("announcements")
      .select("id,title,body,status,published_at,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.rpc("has_permission", { required_permission: "announcements.create" }),
    supabase.rpc("has_permission", { required_permission: "announcements.update" })
  ]);

  return (
    <AdminShell activeSection="اعلان‌ها">
      <AnnouncementsManager
        initialAnnouncements={(data ?? []) as never[]}
        canCreate={canCreate === true}
        canUpdate={canUpdate === true}
        loadError={error ? "دریافت اطلاعات اعلان‌ها انجام نشد. Migration مدیریت اعلان‌ها را روی Supabase اعمال کنید و دسترسی را بررسی کنید." : null}
      />
    </AdminShell>
  );
}
