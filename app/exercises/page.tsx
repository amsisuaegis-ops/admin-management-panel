export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import TrainingManager from "@/components/exercises/training-manager";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export default async function ExercisesPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const [studentsResult, stylesResult, programsResult] = await Promise.all([
    db.from("students").select("id,student_code,first_name,last_name,email,auth_user_id").eq("status", "active").order("last_name").limit(500),
    db.from("sports_styles").select("id,name").eq("is_active", true).order("name"),
    db.from("training_programs").select("id,title,status,created_at,students(first_name,last_name,student_code),sports_styles(name),training_exercises(id,name,instructions,sets_count,reps_count,duration_seconds,rest_seconds,active_days)").order("created_at", { ascending: false }).limit(100)
  ]);
  const error = studentsResult.error || stylesResult.error || programsResult.error;
  return <AdminShell activeSection="تمرین‌ها"><TrainingManager students={(studentsResult.data ?? []) as never[]} styles={(stylesResult.data ?? []) as never[]} programs={(programsResult.data ?? []) as never[]} loadError={error ? "دریافت اطلاعات تمرین‌ها انجام نشد. دسترسی‌ها و Migration را بررسی کنید." : null}/></AdminShell>;
}
