import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function EnrollmentRequestsPage() {
  return (
    <AdminShell activeSection="درخواست‌های ثبت‌نام">
      <ModulePlaceholder
        title="درخواست‌های ثبت‌نام"
        description="این ماژول تا زمان ایجاد جدول درخواست‌ها، سیاست‌های دسترسی و گردش‌کار بررسی و تبدیل درخواست به پرونده هنرجو، عملیاتی نیست."
      />
    </AdminShell>
  );
}
