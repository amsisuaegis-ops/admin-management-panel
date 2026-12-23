export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import SettingsManager from "@/components/settings/settings-manager";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const access = await supabase.rpc("has_permission", { required_permission: "settings.read" });

  if (access.error || access.data !== true) {
    return <AdminShell activeSection="تنظیمات سایت"><div className="content"><section className="panel" role="alert">
      <h1>دسترسی به تنظیمات</h1>
      <p>{access.error ? "بررسی مجوز تنظیمات انجام نشد." : "برای مشاهده تنظیمات، مجوز settings.read لازم است."}</p>
    </section></div></AdminShell>;
  }

  return <AdminShell activeSection="تنظیمات سایت"><SettingsManager /></AdminShell>;
}
