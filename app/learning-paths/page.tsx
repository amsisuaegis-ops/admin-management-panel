export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import LearningPathsManager from "@/components/learning-paths/learning-paths-manager";
import RoadmapLibrary from "@/components/learning-paths/roadmap-library";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export default async function LearningPathsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return (
      <main className="route-state" role="alert">
        <h1>نشست ورود تأیید نشد</h1>
        <p>برای نمایش اهداف و مسیر یادگیری، نشست مدیریتی معتبر لازم است. لطفاً دوباره وارد پنل شوید.</p>
        <a className="button button-primary" href="/login?next=%2Flearning-paths">ورود دوباره به پنل</a>
      </main>
    );
  }
  const db = supabase as unknown as SupabaseClient;

  const [studentsResult, pathsResult, roadmapsResult] = await Promise.all([
    db.from("students").select("id,first_name,last_name,student_code,status,auth_user_id").eq("status", "active").order("first_name").limit(300),
    db.from("learning_paths").select("id,student_id,title,description,category,status,starts_on,ends_on,created_at,students(first_name,last_name,student_code),learning_path_nodes(id,parent_id,title,description,node_type,completion_mode,target_count,unit_label,estimated_minutes,position,learning_path_progress(is_completed,completed_count,student_id))").order("created_at", { ascending: false }).limit(100),
    db.from("learning_roadmaps").select("id,name,description,status,created_at,learning_roadmap_nodes(id,parent_id,title,description,node_type,estimated_minutes,position)").order("created_at", { ascending: false }).limit(200)
  ]);

  return (
    <AdminShell activeSection="اهداف و مسیر یادگیری">
      <details className="panel" style={{ marginBottom: 16, padding: "0 16px" }}>
        <summary style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 54, cursor: "pointer", listStyle: "none", fontWeight: 650 }}>
          <span>کتابخانه قالب‌های اصلی</span>
          <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{(roadmapsResult.data ?? []).filter((item: { status?: string }) => item.status === "active").length.toLocaleString("fa-IR")} قالب فعال</span>
        </summary>
        <div style={{ paddingBottom: 16 }}>
          <RoadmapLibrary
            roadmaps={(roadmapsResult.data ?? []) as never[]}
            loadError={roadmapsResult.error ? "کتابخانه مسیرهای اصلی بارگذاری نشد. وضعیت Migration و دسترسی learning_paths.read را بررسی کنید." : null}
          />
        </div>
      </details>
      <LearningPathsManager
        students={(studentsResult.data ?? []) as never[]}
        paths={(pathsResult.data ?? []) as never[]}
        roadmaps={(roadmapsResult.data ?? []) as never[]}
        loadError={studentsResult.error || pathsResult.error ? "دریافت اطلاعات برنامه‌های هنرجویان کامل نشد. دسترسی دیتابیس و Migration مسیر یادگیری را بررسی کنید." : null}
      />
    </AdminShell>
  );
}
