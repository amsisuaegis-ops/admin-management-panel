export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import StudentLearning from "@/components/student-portal/student-learning";
import SignOutButton from "@/components/auth/sign-out-button";
import Link from "next/link";

export default async function MyLearningPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fmy-learning");
  const db = supabase as unknown as SupabaseClient;

  const { data: student, error: studentError } = await db.from("students")
    .select("id,first_name,last_name,student_code,status")
    .eq("auth_user_id", auth.user.id).maybeSingle();
  if (studentError) redirect("/access-denied");
  if (!student || student.status !== "active") {
    const { data: managerAccess } = await db.rpc("has_permission", {
      required_permission: "dashboard.read"
    });
    if (managerAccess === true) redirect("/");
    redirect("/access-denied");
  }

  const { data: paths, error } = await db.from("learning_paths")
    .select("id,title,description,category,starts_on,ends_on,learning_path_nodes(id,parent_id,title,description,node_type,completion_mode,target_count,unit_label,estimated_minutes,position,is_archived,learning_path_progress(is_completed,completed_count,student_id))")
    .eq("student_id", student.id).eq("status", "published").order("created_at", { ascending: false });

  return (
    <main className="student-portal" dir="rtl">
      <header className="student-portal-header">
        <div className="student-portal-brand">
          <span className="student-portal-mark">N</span>
          <div><span className="eyebrow">فضای اختصاصی هنرجو</span><h1>اهداف و مسیر یادگیری</h1></div>
        </div>
        <div className="student-portal-account">
          <span className="student-portal-student-name">{student.first_name} {student.last_name}</span>
          <span className="student-portal-student-code">{student.student_code}</span>
          <Link className="button button-light" href="/my-training">برنامه ورزشی</Link>
          <SignOutButton />
        </div>
      </header>
      {error ? (
        <section className="panel student-portal-empty"><h2>بارگذاری مسیر یادگیری انجام نشد</h2><p>اطلاعات مسیرها در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید.</p></section>
      ) : (
        <StudentLearning paths={(paths ?? []) as never[]} studentId={student.id} />
      )}
    </main>
  );
}
