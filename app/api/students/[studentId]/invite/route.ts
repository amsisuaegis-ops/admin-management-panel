import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

type WorkerSecrets = {
  SUPABASE_SECRET_KEY?: string;
};

function json(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function POST(request: Request, context: { params: Promise<{ studentId: string }> }) {
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== requestUrl.origin) {
    return json("درخواست از مبدأ معتبر ارسال نشده است.", 403);
  }

  const { studentId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) {
    return json("شناسه هنرجو معتبر نیست.", 400);
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return json("برای ادامه باید دوباره وارد پنل شوید.", 401);
  }

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "students.update"
  });
  if (permissionError || allowed !== true) {
    return json("برای دعوت هنرجو دسترسی لازم را ندارید.", 403);
  }

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("*")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError || !student) return json("پرونده هنرجو پیدا نشد.", 404);

  const studentRecord = student as typeof student & { auth_user_id?: string | null };
  if (studentRecord.auth_user_id) return json("این هنرجو قبلاً به یک حساب کاربری متصل شده است.", 409);
  if (student.status !== "active") return json("فقط برای هنرجوی فعال می‌توان دعوت‌نامه ارسال کرد.", 409);
  if (!student.email) return json("ابتدا ایمیل هنرجو را در پرونده ثبت کنید.", 400);

  let secretKey: string | undefined;
  try {
    const { env } = getCloudflareContext();
    secretKey = (env as typeof env & WorkerSecrets).SUPABASE_SECRET_KEY;
  } catch {
    return json("تنظیمات امن دعوت در محیط سرور کامل نشده است.", 503);
  }

  if (!secretKey) return json("کلید محرمانه دعوت در تنظیمات Worker ثبت نشده است.", 503);

  const { url } = getSupabasePublicEnv();
  const admin = createSupabaseClient(
    url,
    secretKey,
    { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } }
  );

  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(student.email, {
    redirectTo: new URL("/auth/callback", requestUrl.origin).toString()
  });

  if (inviteError) {
    const alreadyExists = /already|registered|exists/i.test(inviteError.message);
    return json(
      alreadyExists
        ? "برای این ایمیل حسابی وجود دارد؛ از گزینه «اتصال حساب» استفاده کنید."
        : "ارسال دعوت‌نامه انجام نشد. تنظیمات Auth و ایمیل Supabase را بررسی کنید.",
      alreadyExists ? 409 : 502
    );
  }

  const { error: linkError } = await supabase.rpc("link_student_account" as never, {
    p_student_id: studentId,
    p_email: student.email
  } as never);

  if (linkError) {
    return json(
      "دعوت‌نامه ارسال شد، اما اتصال خودکار کامل نشد. پس از بررسی حساب، از گزینه «اتصال حساب» استفاده کنید.",
      202
    );
  }

  return NextResponse.json({ message: "دعوت‌نامه ارسال و حساب هنرجو به پرونده متصل شد." });
}
