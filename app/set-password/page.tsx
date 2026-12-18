export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetStudentPasswordForm from "@/components/auth/set-student-password-form";

export default async function SetStudentPasswordPage() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "student_portal.read"
  });
  if (permissionError || allowed !== true) redirect("/access-denied");

  return <SetStudentPasswordForm />;
}
