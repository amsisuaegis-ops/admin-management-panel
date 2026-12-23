export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import FinanceManager from "@/components/finance/finance-manager";
import { createClient } from "@/lib/supabase/server";

export default async function FinancePage() {
  const supabase = await createClient();
  const [readAccess, createAccess, updateAccess, deleteAccess] = await Promise.all([
    supabase.rpc("has_permission", { required_permission: "finance.read" }),
    supabase.rpc("has_permission", { required_permission: "finance.create" }),
    supabase.rpc("has_permission", { required_permission: "finance.update" }),
    supabase.rpc("has_permission", { required_permission: "finance.delete" })
  ]);

  if (readAccess.error || readAccess.data !== true) {
    return <AdminShell activeSection="امور مالی"><div className="content"><section className="panel" role="alert">
      <h1>دسترسی به امور مالی</h1>
      <p>{readAccess.error ? "بررسی مجوز مالی انجام نشد." : "برای مشاهده دفتر مالی، مجوز finance.read لازم است."}</p>
    </section></div></AdminShell>;
  }

  const [{ data, error }, { data: summaryRows, error: summaryError }] = await Promise.all([\n    supabase.from("finance_transactions")
    .select("*")
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(500),\n    supabase.rpc("finance_summary")\n  ]);

  return <AdminShell activeSection="امور مالی">
    <FinanceManager
      initialTransactions={data ?? []}\n      summary={summaryRows?.[0] ?? null}\n      summaryError={summaryError ? "جمع کل مالی دریافت نشد؛ ارقام خلاصه برای جلوگیری از نمایش مقدار ناقص پنهان شده‌اند." : null}
      canCreate={!createAccess.error && createAccess.data === true}
      canUpdate={!updateAccess.error && updateAccess.data === true}
      canDelete={!deleteAccess.error && deleteAccess.data === true}
      loadError={error ? "دریافت دفتر مالی انجام نشد. بررسی کنید Migration دفتر مالی روی Supabase اعمال شده باشد و دسترسی لازم را داشته باشید." : null}
      today={new Date().toISOString().slice(0, 10)}
    />
  </AdminShell>;
}
