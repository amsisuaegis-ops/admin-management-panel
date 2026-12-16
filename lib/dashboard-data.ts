import { Activity, Blocks, FileBarChart, FolderKanban, LayoutDashboard, LifeBuoy, Settings, ShieldCheck, ShoppingBag, Users, Wallet } from "lucide-react";

export const navGroups = [
  { title: "نمای کلی", items: [{ label: "داشبورد", icon: LayoutDashboard }, { label: "تحلیل و گزارش‌ها", icon: FileBarChart }] },
  { title: "مدیریت", items: [{ label: "کاربران", icon: Users }, { label: "نقش‌ها و دسترسی‌ها", icon: ShieldCheck }, { label: "پروژه‌ها", icon: FolderKanban }, { label: "سفارش‌ها", icon: ShoppingBag }, { label: "مالی و پرداخت‌ها", icon: Wallet }] },
  { title: "سیستم", items: [{ label: "ماژول‌ها", icon: Blocks }, { label: "فعالیت‌ها", icon: Activity }, { label: "تنظیمات", icon: Settings }] }
];

export const metrics = [
  { label: "کاربران کل", value: "۲۴٬۸۹۲", change: "+۱۲٫۸٪", positive: true, icon: Users, tone: "violet", detail: "نسبت به ماه گذشته" },
  { label: "درآمد ماه", value: "۸۴۶٫۲", unit: "میلیون تومان", change: "+۸٫۲٪", positive: true, icon: Wallet, tone: "green", detail: "نسبت به ماه گذشته" },
  { label: "سفارش‌های فعال", value: "۱٬۴۲۹", change: "+۴٫۶٪", positive: true, icon: ShoppingBag, tone: "blue", detail: "نسبت به ماه گذشته" },
  { label: "درخواست‌های باز", value: "۳۸", change: "−۲٫۴٪", positive: false, icon: LifeBuoy, tone: "orange", detail: "نسبت به ماه گذشته" }
];

export const bars = [38, 55, 44, 68, 51, 76, 62, 48, 82, 59, 72, 91];
export const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const activities = [
  { initials: "م‌ا", name: "محمد احمدی", action: "ثبت‌نام کاربر جدید", time: "۲ دقیقه پیش", color: "lavender", status: "تکمیل شد" },
  { initials: "س‌م", name: "سارا محمدی", action: "ثبت سفارش #۱۲۸۴", time: "۱۸ دقیقه پیش", color: "mint", status: "در انتظار" },
  { initials: "ع‌ک", name: "علی کریمی", action: "به‌روزرسانی اطلاعات حساب", time: "۴۵ دقیقه پیش", color: "peach", status: "تکمیل شد" },
  { initials: "ن‌ر", name: "نگار رضایی", action: "ارسال درخواست پشتیبانی", time: "۱ ساعت پیش", color: "sky", status: "در حال بررسی" }
];
