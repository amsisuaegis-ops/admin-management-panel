export const dynamic = "force-dynamic";

import type { SupabaseClient } from "@supabase/supabase-js";
import AdminShell from "@/components/layout/admin-shell";
import EnrollmentRequestsManager from "@/components/enrollment-requests/enrollment-requests-manager";
import { createClient } from "@/lib/supabase/server";

type RequestRow = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  preferred_style_id: string | null;
  requested_class_id: string | null;
  notes: string | null;
  status: "pending" | "reviewing" | "accepted" | "rejected" | "converted";
  student_id: string | null;
  created_at: string;
  reviewed_at: string | null;
};

export default async function EnrollmentRequestsPage() {
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const [requestsResult, stylesResult, classesResult, createAccess, updateAccess] = await Promise.all([
    db.from("enrollment_requests")
      .select("id,first_name,last_name,phone,email,preferred_style_id,requested_class_id,notes,status,student_id,created_at,reviewed_at")
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("sports_styles").select("id,name").eq("is_active", true).order("name").limit(200),
    db.from("classes").select("id,name,capacity").eq("status", "active").order("name").limit(200),
    supabase.rpc("has_permission", { required_permission: "enrollment_requests.create" }),
    supabase.rpc("has_permission", { required_permission: "enrollment_requests.update" })
  ]);

  return (
    <AdminShell activeSection="درخواست‌های ثبت‌نام">
      <EnrollmentRequestsManager
        requests={(requestsResult.data ?? []) as RequestRow[]}
        styles={(stylesResult.data ?? []) as { id: string; name: string }[]}
        classes={(classesResult.data ?? []) as { id: string; name: string; capacity: number }[]}
        canCreate={createAccess.data === true}
        canReview={updateAccess.data === true}
        loadError={requestsResult.error || stylesResult.error || classesResult.error
          ? "دریافت اطلاعات درخواست‌ها یا فهرست کلاس‌ها و سبک‌ها انجام نشد. Migration ماژول و مجوزهای دسترسی را بررسی کنید."
          : null}
      />
    </AdminShell>
  );
}
