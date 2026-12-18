import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: true,
  variable: "--font-vazirmatn"
});

export const metadata: Metadata = {
  title: { default: "داشبورد مدیریت", template: "%s | نُوا پنل" },
  description: "پنل مدیریتی یکپارچه برای کنترل کاربران، عملیات و گزارش‌ها",
  applicationName: "نُوا پنل",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body className={vazirmatn.variable} data-theme="dark">{children}</body>
    </html>
  );
}
