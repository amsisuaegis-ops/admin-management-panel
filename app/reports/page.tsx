export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import ReportsManager, { type ReportMetric } from "@/components/reports/reports-manager";
import { createClient } from "@/lib/supabase/server";

export default async function ReportsPage() {
  const supabase = await createClient();
  const [access, exportAccess] = await Promise.all([
    supabase.rpc("has_permission", { required_permission: "reports.read" }),
    supabase.rpc("has_permission", { required_permission: "reports.export" })
  ]);

  if (access.error || access.data !== true) {
    return <AdminShell activeSection="گزارش‌ها"><div className="content"><section className="panel" role="alert">
      <h1>دسترسی به گزارش‌ها</h1>
      <p>{access.error ? "بررسی مجوز گزارش‌ها انجام نشد." : "برای مشاهده گزارش‌ها، مجوز reports.read لازم است."}</p>
    </section></div></AdminShell>;
  }

  const now = new Date();
  const [students, activeStudents, inactiveStudents, terms, activeTerms, classes, activeClasses,
    upcomingSessions, completedSessions, publishedPrograms, completedExercises, publishedPaths,
    completedLearningItems, publishedAnnouncements, auditEvents] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "inactive"),
    supabase.from("terms").select("id", { count: "exact", head: true }),
    supabase.from("terms").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("classes").select("id", { count: "exact", head: true }),
    supabase.from("classes").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("class_sessions").select("id", { count: "exact", head: true }).eq("status", "scheduled").gte("starts_at", now.toISOString()),
    supabase.from("class_sessions").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabase.from("training_programs").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("training_exercise_completions").select("id", { count: "exact", head: true }),
    supabase.from("learning_paths").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("learning_path_progress").select("id", { count: "exact", head: true }).eq("is_completed", true),
    supabase.from("announcements").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("audit_logs").select("id", { count: "exact", head: true })
  ]);

  const results = [students, activeStudents, inactiveStudents, terms, activeTerms, classes, activeClasses,
    upcomingSessions, completedSessions, publishedPrograms, completedExercises, publishedPaths,
    completedLearningItems, publishedAnnouncements, auditEvents];
  const failed = results.some((result) => Boolean(result.error));
  const metrics: ReportMetric[] = [
    { label: "کل هنرجویان", value: students.error ? null : students.count ?? 0, detail: "تمام پرونده‌های ثبت‌شده" },
    { label: "هنرجویان فعال", value: activeStudents.error ? null : activeStudents.count ?? 0, detail: "وضعیت فعال" },
    { label: "هنرجویان غیرفعال", value: inactiveStudents.error ? null : inactiveStudents.count ?? 0, detail: "وضعیت غیرفعال" },
    { label: "کل ترم‌ها", value: terms.error ? null : terms.count ?? 0, detail: "تمام ترم‌ها" },
    { label: "ترم‌های فعال", value: activeTerms.error ? null : activeTerms.count ?? 0, detail: "در حال برگزاری" },
    { label: "کل کلاس‌ها", value: classes.error ? null : classes.count ?? 0, detail: "تمام وضعیت‌ها" },
    { label: "کلاس‌های فعال", value: activeClasses.error ? null : activeClasses.count ?? 0, detail: "قابل برگزاری" },
    { label: "جلسات پیش‌رو", value: upcomingSessions.error ? null : upcomingSessions.count ?? 0, detail: "جلسات زمان‌بندی‌شده آینده" },
    { label: "جلسات تکمیل‌شده", value: completedSessions.error ? null : completedSessions.count ?? 0, detail: "جلسات با وضعیت تکمیل‌شده" },
    { label: "برنامه‌های تمرینی منتشرشده", value: publishedPrograms.error ? null : publishedPrograms.count ?? 0, detail: "برنامه‌های قابل مشاهده برای هنرجو" },
    { label: "تکمیل تمرین‌ها", value: completedExercises.error ? null : completedExercises.count ?? 0, detail: "ثبت‌های تکمیل تمرین" },
    { label: "مسیرهای یادگیری منتشرشده", value: publishedPaths.error ? null : publishedPaths.count ?? 0, detail: "مسیرهای فعال برای هنرجو" },
    { label: "موارد یادگیری تکمیل‌شده", value: completedLearningItems.error ? null : completedLearningItems.count ?? 0, detail: "پیشرفت ثبت‌شده" },
    { label: "اعلان‌های منتشرشده", value: publishedAnnouncements.error ? null : publishedAnnouncements.count ?? 0, detail: "اعلان‌های قابل مشاهده" },
    { label: "رویدادهای ممیزی", value: auditEvents.error ? null : auditEvents.count ?? 0, detail: "سوابق ثبت‌شده فعالیت" }
  ];

  return <AdminShell activeSection="گزارش‌ها">
    <ReportsManager
      metrics={metrics}
      generatedAt={new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(now)}
      canExport={!exportAccess.error && exportAccess.data === true}
      hasErrors={failed}
    />
  </AdminShell>;
}
