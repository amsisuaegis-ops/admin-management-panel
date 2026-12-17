import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function ExercisesPage() {
  return <AdminShell activeSection="تمرین‌ها"><ModulePlaceholder title="تمرین‌ها" description="تعریف تمرین‌های عمومی و اختصاصی و اتصال آن‌ها به هنرجو و ترم." /></AdminShell>;
}
