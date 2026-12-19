import AdminShell from "@/components/layout/admin-shell";
import DashboardOverview from "@/components/dashboard/dashboard-overview";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const [
    studentsResult,
    activeStudentsResult,
    termsResult,
    activeTermsResult,
    classesResult,
    upcomingSessionsResult,
    activeProgramsResult,
    exercisesResult
  ] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("terms").select("id", { count: "exact", head: true }),
    supabase.from("terms").select("id", { count: "exact", head: true }).eq("status", "active"),
    // @ts-expect-error Live schema contains classes; generated Database types have not been refreshed yet.
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("status", "active"),
    // @ts-expect-error Live schema contains class_sessions; generated Database types have not been refreshed yet.
    supabase.from("class_sessions").select("id", { count: "exact", head: true }).eq("status", "scheduled").gte("starts_at", now),
    // @ts-expect-error Live schema contains training_programs; generated Database types have not been refreshed yet.
    supabase.from("training_programs").select("id", { count: "exact", head: true }).eq("status", "published"),
    // @ts-expect-error Live schema contains training_exercises; generated Database types have not been refreshed yet.
    supabase.from("training_exercises").select("id", { count: "exact", head: true })
  ]);

  return (
    <AdminShell activeSection="داشبورد">
      <DashboardOverview
        metrics={{
          students: studentsResult.error ? null : studentsResult.count ?? 0,
          activeStudents: activeStudentsResult.error ? null : activeStudentsResult.count ?? 0,
          terms: termsResult.error ? null : termsResult.count ?? 0,
          activeTerms: activeTermsResult.error ? null : activeTermsResult.count ?? 0,
          classes: classesResult.error ? null : classesResult.count ?? 0,
          upcomingSessions: upcomingSessionsResult.error ? null : upcomingSessionsResult.count ?? 0,
          activePrograms: activeProgramsResult.error ? null : activeProgramsResult.count ?? 0,
          exercises: exercisesResult.error ? null : exercisesResult.count ?? 0
        }}
      />
    </AdminShell>
  );
}
