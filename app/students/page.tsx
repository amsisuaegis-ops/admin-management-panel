import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function StudentsPage() {
  return <AdminShell activeSection="هنرجویان"><ModulePlaceholder title="هنرجویان" description="پرونده هنرجویان، اطلاعات تماس، وضعیت عضویت و اتصال به ترم‌ها." /></AdminShell>;
}
