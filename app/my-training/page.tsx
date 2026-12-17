export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import SignOutButton from "@/components/auth/sign-out-button";
import StudentTraining from "@/components/student-portal/student-training";

export default async function MyTrainingPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fmy-training");
  const db = supabase as unknown as SupabaseClient;
  const { data: student } = await db.from("students").select("id,first_name,last_name,student_code").eq("auth_user_id", auth.user.id).maybeSingle();
  if (!student) redirect("/access-denied");
  const { data: programs } = await db.from("training_programs")
    .select("id,title,description,starts_on,ends_on,sports_styles(name),training_exercises(id,name,instructions,sets_count,reps_count,duration_seconds,rest_seconds)")
    .eq("student_id", student.id).eq("status", "published").order("created_at", { ascending: false });
  return <><StudentTraining student={student as never} programs={(programs ?? []) as never[]}/><div className="student-portal-signout"><SignOutButton/></div></>;
}
