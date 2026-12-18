import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function FinancePage() {
  return <AdminShell activeSection="امور مالی"><ModulePlaceholder title="امور مالی" description="نمای مالی، تراکنش‌ها و تطبیق پرداخت‌ها." /></AdminShell>;
}
