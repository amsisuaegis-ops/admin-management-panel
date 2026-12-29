import { Activity, Bell, Blocks, BookOpen, BookOpenCheck, Calendar, ClipboardList, Clock, Dumbbell, FileBarChart, FolderKanban, GraduationCap, Image, LayoutDashboard, Megaphone, MessageSquare, Send, Settings, ShieldCheck, ShoppingBag, Tag, Users, UserCog, Wallet, Workflow } from "lucide-react";

export const navGroups = [
  { title: "نمای کلی", icon: LayoutDashboard, items: [{ label: "داشبورد", icon: LayoutDashboard }] },
  { title: "مدیریت آموزشی", icon: GraduationCap, items: [
    { label: "هنرجویان", icon: Users },
    { label: "ترم‌ها", icon: Calendar },
    { label: "کلاس‌ها و جلسات", icon: ClipboardList },
    { label: "مدیریت یادگیری", icon: BookOpenCheck }
  ] },
  { title: "ورزش و تمرین", icon: Dumbbell, items: [
    { label: "سبک‌های ورزشی", icon: Dumbbell },
    { label: "تمرین‌ها", icon: BookOpen }
  ] },
  { title: "ثبت‌نام و مالی", icon: Wallet, items: [
    { label: "درخواست‌های ثبت‌نام", icon: FileBarChart },
    { label: "تعرفه‌ها و شهریه", icon: Tag },
    { label: "امور مالی", icon: Wallet },
    { label: "سفارش‌ها", icon: ShoppingBag }
  ] },
  { title: "ارتباطات و محتوا", icon: MessageSquare, items: [
    { label: "اعلان‌ها", icon: Bell },
    { label: "یادآوری‌ها", icon: Clock },
    { label: "تبلیغات و بنرها", icon: Image },
    { label: "تلگرام", icon: Send }
  ] },
  { title: "کاربران و دسترسی‌ها", icon: ShieldCheck, items: [
    { label: "کاربران", icon: UserCog },
    { label: "نقش‌ها و دسترسی‌ها", icon: ShieldCheck }
  ] },
  { title: "ابزارها و گردش‌کار", icon: Workflow, items: [
    { label: "پروژه‌ها", icon: FolderKanban },
    { label: "ماژول‌ها", icon: Blocks },
    { label: "فعالیت‌ها", icon: Activity }
  ] },
  { title: "مدیریت سامانه", icon: Settings, items: [
    { label: "گزارش‌ها", icon: FileBarChart },
    { label: "تنظیمات سایت", icon: Settings }
  ] }
];

export type DashboardMetric = { label: string; value: string; unit?: string; change: string; positive: boolean; icon: typeof Users; tone: string; detail: string };

export const metrics: DashboardMetric[] = [
  { label: "هنرجویان ثبت‌شده", value: "۱٬۲۸۴", change: "+۱۲٫۸٪", positive: true, icon: Users, tone: "violet", detail: "آمار نمونه · نسبت به ماه قبل" },
  { label: "ترم‌های فعال", value: "۳", change: "+۱", positive: true, icon: Calendar, tone: "green", detail: "آمار نمونه" },
  { label: "کلاس‌های برنامه‌ریزی‌شده", value: "۲۴", change: "+۴٫۶٪", positive: true, icon: ClipboardList, tone: "blue", detail: "آمار نمونه" },
  { label: "درخواست‌های ثبت‌نام", value: "۳۸", change: "−۲٫۴٪", positive: false, icon: Megaphone, tone: "orange", detail: "آمار نمونه · نیازمند بررسی" }
];

export const bars = [38, 55, 44, 68, 51, 76, 62, 48, 82, 59, 72, 91];
export const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const activities = [
  { initials: "م‌ا", name: "محمد احمدی", action: "ثبت‌نام کاربر جدید", time: "۲ دقیقه پیش", color: "lavender", status: "تکمیل شد" },
  { initials: "س‌م", name: "سارا محمدی", action: "ثبت سفارش #۱۲۸۴", time: "۱۸ دقیقه پیش", color: "mint", status: "در انتظار" },
  { initials: "ع‌ک", name: "علی کریمی", action: "به‌روزرسانی اطلاعات حساب", time: "۴۵ دقیقه پیش", color: "peach", status: "تکمیل شد" },
  { initials: "ن‌ر", name: "نگار رضایی", action: "ارسال درخواست پشتیبانی", time: "۱ ساعت پیش", color: "sky", status: "در حال بررسی" }
];
