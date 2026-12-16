import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "پنل مدیریت | مرکز فرماندهی",
  description: "پنل مدیریتی یکپارچه برای کنترل کاربران، عملیات و گزارش‌ها"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}