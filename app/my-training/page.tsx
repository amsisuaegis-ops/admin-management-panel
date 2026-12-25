export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import StudentTraining from "@/components/student-portal/student-training";

export default async function MyTrainingPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fmy-training");

  const db = supabase as unknown as SupabaseClient;
  const { data: student, error: studentError } = await db
    .from("students")
    .select("id,first_name,last_name,student_code,status")
    .eq("auth_user_id", auth.user.id)
    .maybeSingle();

  if (studentError) redirect("/access-denied");
  if (!student || student.status !== "active") {
    const { data: managerAccess } = await db.rpc("has_permission", {
      required_permission: "dashboard.read"
    });
    if (managerAccess === true) redirect("/");
    redirect("/access-denied");
  }

  const { data: programs, error: programsError } = await db
    .from("training_programs")
    .select("id,title,description,starts_on,ends_on,sports_styles(name),training_exercises(id,name,instructions,sets_count,reps_count,duration_seconds,rest_seconds)")
    .eq("student_id", student.id)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (programsError) {
    return (
      <main className="student-portal" dir="rtl">
        <section className="panel student-portal-empty">
          <h1>بارگذاری برنامه‌ها انجام نشد</h1>
          <p>ارتباط با اطلاعات تمرینی برقرار نشد. لطفاً کمی بعد دوباره تلاش کنید یا با مدیریت مجموعه تماس بگیرید.</p>
        </section>
      </main>
    );
  }

  const activityStart = new Date();
  activityStart.setUTCDate(activityStart.getUTCDate() - 170);
  const earliestProgramStart = (programs ?? [])
    .map((program) => program.starts_on)
    .filter((value): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort()[0];
  const completionStart = earliestProgramStart ?? activityStart.toISOString().slice(0, 10);
  const { data: completions, error: completionsError } = await db
    .from("training_exercise_completions")
    .select("exercise_id,program_id,completed_on")
    .eq("student_id", student.id)
    .gte("completed_on", completionStart)
    .order("completed_on", { ascending: false });

  if (completionsError) {
    return (
      <main className="student-portal" dir="rtl">
        <section className="panel student-portal-empty">
          <h1>بارگذاری سوابق تمرین انجام نشد</h1>
          <p>اطلاعات ثبت فعالیت در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید.</p>
        </section>
      </main>
    );
  }

  return (
    <StudentTraining
      student={student as never}
      programs={(programs ?? []) as never[]}
      completions={(completions ?? []) as never[]}
    />
  );
}
