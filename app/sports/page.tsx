export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import SportsManager from "@/components/sports/sports-manager";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export default async function SportsPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const [{ data, error }, { data: students, error: studentsError }] = await Promise.all([\n    db.from("sports_styles").select("id,name,description,is_active,created_at").order("name"),\n    db.from("students").select("id,student_code,first_name,last_name").eq("status", "active").order("last_name").limit(500)\n  ]);
  return <AdminShell activeSection="سبک‌های ورزشی"><SportsManager styles={(data ?? []) as never[]} students={(students ?? []) as never[]} loadError={error || studentsError ? "دریافت اطلاعات سبک‌ها یا هنرجویان انجام نشد." : null}/></AdminShell>;
}
