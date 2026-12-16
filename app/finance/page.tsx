import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function FinancePage() {
  return <AdminShell activeSection="مالی و پرداخت‌ها"><ModulePlaceholder title="مالی و پرداخت‌ها" description="نمای مالی، تراکنش‌ها و تطبیق پرداخت‌ها." /></AdminShell>;
}
