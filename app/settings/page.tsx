import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function SettingsPage() {
  return <AdminShell activeSection="تنظیمات سایت"><ModulePlaceholder title="تنظیمات سایت" description="تنظیمات عمومی، ترجیحات محیط و پیکربندی سامانه." /></AdminShell>;
}
