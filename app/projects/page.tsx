import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function ProjectsPage() {
  return <AdminShell activeSection="پروژه‌ها"><ModulePlaceholder title="پروژه‌ها" description="مدیریت پروژه‌ها، وضعیت اجرا، اعضا و چرخه پیشرفت." /></AdminShell>;
}
