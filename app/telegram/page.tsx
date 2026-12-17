import AdminShell from "@/components/layout/admin-shell";
import ModulePlaceholder from "@/components/shared/module-placeholder";

export default function TelegramPage() {
  return <AdminShell activeSection="تنظیمات تلگرام"><ModulePlaceholder title="تنظیمات تلگرام" description="پیکربندی اتصال تلگرام و مدیریت اعلان‌ها و پیام‌های ارسالی." /></AdminShell>;
}
