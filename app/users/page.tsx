import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function UsersPage() {
  return <AdminShell activeSection="کاربران"><ModulePlaceholder title="کاربران" description="مدیریت حساب‌ها، وضعیت کاربران، دعوت‌نامه‌ها و جزئیات پروفایل‌ها." /></AdminShell>;
}
