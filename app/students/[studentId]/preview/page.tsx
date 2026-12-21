export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import StudentLearning from "@/components/student-portal/student-learning";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function AdminStudentLearningPreviewPage({
  params
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  if (!uuid.test(studentId)) redirect("/access-denied");

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    redirect(`/login?next=${encodeURIComponent(`/students/${studentId}/preview`)}`);
  }

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "learning_paths.read"
  });
  if (permissionError || allowed !== true) redirect("/access-denied");

  const db = supabase as unknown as SupabaseClient;
  const { data: student, error: studentError } = await db
    .from("students")
    .select("id,first_name,last_name,student_code,status")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError || !student) redirect("/access-denied");

  const { data: paths, error: pathsError } = await db
    .from("learning_paths")
    .select("id,title,description,category,starts_on,ends_on,learning_path_nodes(id,parent_id,title,description,node_type,completion_mode,target_count,unit_label,estimated_minutes,position,learning_path_progress(is_completed,completed_count,student_id))")
    .eq("student_id", student.id)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return (
    <main className="student-portal" dir="rtl">
      <div className="student-preview-banner" dir="rtl">
        <span>
          <strong>پیش‌نمایش مدیریتی پنل هنرجو</strong>
          {" · "}
          {student.first_name} {student.last_name}
          {" · "}
          {student.student_code}
          {" · "}
          فقط مشاهده؛ هیچ تغییری در پیشرفت هنرجو ذخیره نمی‌شود.
        </span>
        <Link href="/students" aria-label="بازگشت به مدیریت هنرجویان">بازگشت به هنرجویان</Link>
      </div>
      {pathsError ? (
        <section className="panel student-portal-empty">
          <h2>بارگذاری مسیر یادگیری انجام نشد</h2>
          <p>اطلاعات این هنرجو در دسترس نیست. دسترسی دیتابیس و مجوز مشاهده مسیرهای یادگیری را بررسی کنید.</p>
        </section>
      ) : (
        <StudentLearning key={student.id} studentId={student.id} paths={(paths ?? []) as never[]} readOnly />
      )}
    </main>
  );
}
