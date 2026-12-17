import AdminShell from "@/components/layout/admin-shell";
import DashboardOverview from "@/components/dashboard/dashboard-overview";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();

  const [studentsResult, activeStudentsResult, termsResult, activeTermsResult] =
    await Promise.all([
      supabase.from("students").select("id", { count: "exact", head: true }),
      supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("terms").select("id", { count: "exact", head: true }),
      supabase.from("terms").select("id", { count: "exact", head: true }).eq("status", "active")
    ]);

  return (
    <AdminShell activeSection="داشبورد">
      <DashboardOverview
        metrics={{
          students: studentsResult.error ? null : studentsResult.count ?? 0,
          activeStudents: activeStudentsResult.error ? null : activeStudentsResult.count ?? 0,
          terms: termsResult.error ? null : termsResult.count ?? 0,
          activeTerms: activeTermsResult.error ? null : activeTermsResult.count ?? 0
        }}
      />
    </AdminShell>
  );
}
