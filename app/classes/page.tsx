export const dynamic = "force-dynamic";

import type { SupabaseClient } from "@supabase/supabase-js";
import AdminShell from "@/components/layout/admin-shell";
import ClassesManager from "@/components/classes/classes-manager";
import { createClient } from "@/lib/supabase/server";

type SessionRecord = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: "scheduled" | "completed" | "cancelled";
  notes: string | null;
};
type EnrollmentRecord = {
  student_id: string;
  status: "active" | "paused" | "completed";
  students: { id: string; student_code: string; first_name: string; last_name: string; phone: string; status?: string } | null;
};
type ClassRecord = {
  id: string;
  code: string;
  name: string;
  style_id: string | null;
  term_id: string | null;
  coach_name: string | null;
  location: string | null;
  capacity: number;
  description: string | null;
  status: "draft" | "active" | "paused" | "completed" | "archived";
  class_sessions: SessionRecord[] | null;
  class_students: EnrollmentRecord[] | null;
};

export default async function ClassesPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const [classesResult, stylesResult, termsResult, studentsResult] = await Promise.all([
    db.from("classes").select("id,code,name,style_id,term_id,coach_name,location,capacity,description,status,class_sessions(id,title,starts_at,ends_at,status,notes),class_students(student_id,status,students!class_students_student_id_fkey(id,student_code,first_name,last_name,phone))").order("created_at", { ascending: false }).limit(100),
    db.from("sports_styles").select("id,name").order("name").limit(200),
    db.from("terms").select("id,name,status").order("start_date", { ascending: false }).limit(100),
    db.from("students").select("id,student_code,first_name,last_name,phone,status").eq("status", "active").order("last_name").limit(500)
  ]);

  const records = (classesResult.data ?? []) as unknown as ClassRecord[];
  return <AdminShell activeSection="کلاس‌ها و جلسات">
    <ClassesManager
      initialClasses={records.map((row) => ({
        ...row,
        sessions: [...(row.class_sessions ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
        enrollments: (row.class_students ?? []).map((entry) => ({ ...entry, student: entry.students }))
      }))}
      styles={stylesResult.data ?? []}
      terms={termsResult.data ?? []}
      students={studentsResult.data ?? []}
      loadError={classesResult.error ? "دریافت کلاس‌ها انجام نشد. ابتدا Migration کلاس‌ها و جلسات را روی Supabase اعمال کنید و مجوز classes.read را بررسی کنید." : stylesResult.error || termsResult.error || studentsResult.error ? "بخشی از فهرست سبک‌ها، ترم‌ها یا هنرجویان بارگذاری نشد." : null}
    />
  </AdminShell>;
}