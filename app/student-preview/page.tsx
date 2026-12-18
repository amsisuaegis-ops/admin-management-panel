export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import StudentTraining from "@/components/student-portal/student-training";

const DEMO_STUDENT_CODE = "STU-4B3A28B3";

export default async function StudentPortalPreviewPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fstudent-preview");

  const { data: canPreview, error: permissionError } = await supabase.rpc(
    "has_permission",
    { required_permission: "dashboard.read" }
  );
  if (permissionError || canPreview !== true) redirect("/access-denied");

  const db = supabase as unknown as SupabaseClient;
  const { data: student, error: studentError } = await db
    .from("students")
    .select("id,first_name,last_name,student_code")
    .eq("student_code", DEMO_STUDENT_CODE)
    .maybeSingle();

  if (studentError || !student) redirect("/access-denied");

  const { data: programs, error: programsError } = await db
    .from("training_programs")
    .select("id,title,description,starts_on,ends_on,sports_styles(name),training_exercises(id,name,instructions,sets_count,reps_count,duration_seconds,rest_seconds)")
    .eq("student_id", student.id)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (programsError) throw new Error("امکان بارگذاری پیش‌نمایش برنامه تمرینی وجود ندارد.");

  const activityStart = new Date();
  activityStart.setUTCDate(activityStart.getUTCDate() - 170);
  const { data: completions, error: completionsError } = await db
    .from("training_exercise_completions")
    .select("exercise_id,program_id,completed_on")
    .eq("student_id", student.id)
    .gte("completed_on", activityStart.toISOString().slice(0, 10))
    .order("completed_on", { ascending: false });

  if (completionsError) throw new Error("امکان بارگذاری سوابق فعالیت هنرجو وجود ندارد.");

  return (
    <>
      <div
        dir="rtl"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          margin: "16px auto",
          width: "min(1100px, calc(100% - 32px))",
          padding: "12px 16px",
          border: "1px solid #22d3ee55",
          borderRadius: 12,
          background: "color-mix(in srgb, var(--surface, #10131b) 94%, #22d3ee)",
          color: "var(--text, #f1f2f8)",
          fontSize: 12
        }}
      >
        <span><strong>حالت پیش‌نمایش مدیریتی</strong> · تیک‌ها فقط برای نمایش قابل تغییرند و با تازه‌سازی صفحه پاک می‌شوند؛ هیچ سابقه‌ای ذخیره نمی‌شود.</span>
        <a href="/students" aria-label="بازگشت به مدیریت هنرجویان" style={{ color: "#22d3ee", textDecoration: "none", fontWeight: 700 }}>بازگشت به هنرجویان</a>
      </div>
      <StudentTraining student={student as never} programs={(programs ?? []) as never[]} completions={(completions ?? []) as never[]} showSignOut={false} interactive={false} previewOnly />
    </>
  );
}
