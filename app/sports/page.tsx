export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import SportsManager from "@/components/sports/sports-manager";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export default async function SportsPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data, error } = await db.from("sports_styles").select("id,name,description,is_active,created_at").order("name");
  return <AdminShell activeSection="سبک‌های ورزشی"><SportsManager styles={(data ?? []) as never[]} loadError={error ? "دریافت سبک‌ها انجام نشد. Migration برنامه تمرینی را روی Supabase اعمال کنید." : null}/></AdminShell>;
}
