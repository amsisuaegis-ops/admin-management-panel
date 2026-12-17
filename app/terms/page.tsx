export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import TermsManager from "@/components/terms/terms-manager";
import { createClient } from "@/lib/supabase/server";

export default async function TermsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("terms")
    .select("*")
    .order("start_date", { ascending: false })
    .limit(100);

  return (
    <AdminShell activeSection="ترم‌ها">
      <TermsManager
        initialTerms={data ?? []}
        loadError={error ? "دریافت اطلاعات انجام نشد. بررسی کنید Migration مدیریت ترم‌ها روی Supabase اعمال شده باشد و دسترسی لازم را داشته باشید." : null}
      />
    </AdminShell>
  );
}
