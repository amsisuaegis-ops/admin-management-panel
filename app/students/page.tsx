export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import StudentsManager from "@/components/students/students-manager";
import { createClient } from "@/lib/supabase/server";

export default async function StudentsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <AdminShell activeSection="هنرجویان">
      <StudentsManager
        initialStudents={data ?? []}
        loadError={error ? "دریافت اطلاعات انجام نشد. بررسی کنید Migration هنرجویان روی Supabase اعمال شده باشد و دسترسی لازم را داشته باشید." : null}
      />
    </AdminShell>
  );
}
