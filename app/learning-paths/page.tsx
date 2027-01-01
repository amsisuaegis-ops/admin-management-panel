export const dynamic = "force-dynamic";

import AdminShell from "@/components/layout/admin-shell";
import LearningPathsManager from "@/components/learning-paths/learning-paths-manager";
import LearningWorkspace from "@/components/learning-paths/learning-workspace";
import RoadmapLibrary from "@/components/learning-paths/roadmap-library";
import LearningSectionBoundary from "@/components/learning-paths/learning-section-boundary";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeRead } from "@/lib/supabase/safe-read";

export default async function LearningPathsPage() {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch (error) {
    console.error("Learning paths Supabase client initialization failed:", error);
    return (
      <main className="route-state" role="alert">
        <h1>اتصال سرویس مدیریت یادگیری برقرار نشد</h1>
        <p>تنظیمات اتصال یا نشست سرور در دسترس نیست. پیکربندی سرویس را بررسی کنید و دوباره تلاش کنید.</p>
        <a className="button button-primary" href="/learning-paths">تلاش دوباره</a>
      </main>
    );
  }

  let authUser: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"] = null;
  let authCheckFailed = false;

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      authCheckFailed = true;
    } else {
      authUser = data.user;
    }
  } catch {
    authCheckFailed = true;
  }

  if (authCheckFailed) {
    return (
      <main className="route-state" role="alert">
        <h1>بررسی نشست ورود انجام نشد</h1>
        <p>ارتباط با سرویس احراز هویت برقرار نشد. دوباره تلاش کنید.</p>
        <a className="button button-primary" href="/learning-paths">تلاش دوباره</a>
      </main>
    );
  }

  if (!authUser) {
    return (
      <main className="route-state" role="alert">
        <h1>نشست ورود تأیید نشد</h1>
        <p>برای نمایش مدیریت یادگیری، نشست مدیریتی معتبر لازم است. لطفاً دوباره وارد پنل شوید.</p>
        <a className="button button-primary" href="/login?next=%2Flearning-paths">ورود دوباره به پنل</a>
      </main>
    );
  }

  const db = supabase as unknown as SupabaseClient;

  const [studentsResult, pathsResult, roadmapsResult, revisionsResult, approvedRevisionsResult] = await Promise.all([
    safeRead(db.from("students").select("id,first_name,last_name,student_code,status,auth_user_id").eq("status", "active").order("first_name").limit(300)),
    safeRead(db.from("learning_paths").select("id,student_id,title,description,category,status,starts_on,ends_on,created_at,updated_at,students(first_name,last_name,student_code),learning_path_nodes(id,parent_id,title,description,node_type,completion_mode,target_count,unit_label,estimated_minutes,position,is_archived,source_roadmap_node_id,learning_path_progress(is_completed,completed_count,student_id))").order("created_at", { ascending: false }).limit(100)),
    safeRead(db.from("learning_roadmaps").select("id,name,description,status,created_at,learning_roadmap_nodes(id,parent_id,title,description,node_type,estimated_minutes,position,is_archived)").order("created_at", { ascending: false }).limit(200)),
    safeRead(db.from("learning_roadmap_revisions").select("id,roadmap_id,revision_number,name,description,created_at,snapshot").eq("status", "pending").order("created_at", { ascending: true }).limit(50)),
    safeRead(db.from("learning_roadmap_revisions").select("id,roadmap_id,revision_number").eq("status", "approved").order("revision_number", { ascending: false }).limit(2000))
  ]);

  const roadmaps = roadmapsResult.data ?? [];
  const paths = pathsResult.data ?? [];
  const approvedRevisionIds: Record<string, string> = {};
  for (const revision of approvedRevisionsResult.data ?? []) {
    if (!approvedRevisionIds[revision.roadmap_id]) approvedRevisionIds[revision.roadmap_id] = revision.id;
  }

  return (
    <AdminShell activeSection="مدیریت یادگیری">
      <LearningWorkspace
        collectionCount={roadmaps.length}
        programCount={paths.length}
        collections={
          <LearningSectionBoundary label="کتابخانه محتوا">
            <RoadmapLibrary
              roadmaps={roadmaps as never[]}
              approvedRevisionIds={approvedRevisionIds}
              pendingRevisions={(revisionsResult.data ?? []) as never[]}
              loadError={roadmapsResult.error || revisionsResult.error || approvedRevisionsResult.error ? "مجموعه‌های آموزشی بارگذاری نشد. وضعیت Migration و دسترسی learning_paths.read را بررسی کنید." : null}
            />
          </LearningSectionBoundary>
        }
        studentPrograms={
          <LearningSectionBoundary label="برنامه‌های هنرجویان">
            <LearningPathsManager
              students={(studentsResult.data ?? []) as never[]}
              paths={paths as never[]}
              roadmaps={roadmaps as never[]}
              loadError={studentsResult.error || pathsResult.error ? "دریافت اطلاعات برنامه‌های هنرجویان کامل نشد. دسترسی دیتابیس و Migration مسیر یادگیری را بررسی کنید." : null}
            />
          </LearningSectionBoundary>
        }
      />
    </AdminShell>
  );
}
