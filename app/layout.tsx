import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "داشبورد مدیریت", template: "%s | نُوا پنل" },
  description: "پنل مدیریتی یکپارچه برای کنترل کاربران، عملیات و گزارش‌ها",
  applicationName: "نُوا پنل",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
