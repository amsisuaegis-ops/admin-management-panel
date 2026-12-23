export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import StudentLearning from "@/components/student-portal/student-learning";
import PublishedBanners from "@/components/shared/published-banners";

const DEMO_STUDENT_CODE = "STU-4B3A28B3";

export default async function StudentPortalLearningPreviewPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    redirect("/login?next=%2Fstudent-preview%2Flearning");
  }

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

  const { data: paths, error: pathsError } = await db
    .from("learning_paths")
    .select("id,title,description,category,starts_on,ends_on,learning_path_nodes(id,parent_id,title,description,node_type,completion_mode,target_count,unit_label,estimated_minutes,position,learning_path_progress(is_completed,completed_count,student_id))")
    .eq("student_id", student.id)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return (
    <main className="student-portal" dir="rtl">
      <PublishedBanners position="student_portal" />
      <div className="student-preview-banner" dir="rtl">
        <span>
          <strong>پیش‌نمایش مدیریتی اهداف و مسیر یادگیری</strong>
          {" · "}
          {student.first_name} {student.last_name}
          {" · "}
          {student.student_code}
          {" · "}
          فقط مشاهده؛ هیچ تغییری در پیشرفت هنرجو ذخیره نمی‌شود.
        </span>
        <Link href="/student-preview" aria-label="بازگشت به برنامه تمرینی">بازگشت به برنامه تمرینی</Link>
      </div>
      {pathsError ? (
        <section className="panel student-portal-empty">
          <h2>بارگذاری مسیر یادگیری انجام نشد</h2>
          <p>اطلاعات مسیرهای یادگیری در دسترس نیست. لطفاً دسترسی دیتابیس را بررسی کنید.</p>
        </section>
      ) : (
        <StudentLearning key={student.id} paths={(paths ?? []) as never[]} studentId={student.id} readOnly />
      )}
    </main>
  );
}
