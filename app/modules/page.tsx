import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function ModulesPage() {
  return <AdminShell activeSection="ماژول‌ها"><ModulePlaceholder title="ماژول‌ها" description="مدیریت قابلیت‌ها و ماژول‌های فعال سامانه." /></AdminShell>;
}
