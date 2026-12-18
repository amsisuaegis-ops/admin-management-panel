import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

type WorkerSecrets = {
  SUPABASE_SECRET_KEY?: string;
};

function json(message: string, status: number) {
  return NextResponse.json({ message }, {
    status,
    headers: { "Cache-Control": "private, no-store" }
  });
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export async function POST(
  request: Request,
  context: { params: Promise<{ studentId: string }> }
) {
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== requestUrl.origin) {
    return json("درخواست از مبدأ معتبر ارسال نشده است.", 403);
  }

  const { studentId } = await context.params;
  if (!isUuid(studentId)) return json("شناسه هنرجو معتبر نیست.", 400);

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return json("برای ادامه باید دوباره وارد پنل شوید.", 401);
  }

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "students.update"
  });
  if (permissionError || allowed !== true) {
    return json("برای ساخت لینک اختصاصی هنرجو دسترسی لازم را ندارید.", 403);
  }

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id,first_name,last_name,email,status,auth_user_id")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError || !student) return json("پرونده هنرجو پیدا نشد.", 404);
  if (student.auth_user_id) return json("این هنرجو قبلاً حساب اختصاصی فعال دارد.", 409);
  if (student.status !== "active") return json("فقط برای هنرجوی فعال می‌توان لینک ورود ساخت.", 409);
  if (!student.email) return json("ابتدا ایمیل هنرجو را در پرونده ثبت کنید.", 400);

  const email = student.email.trim().toLowerCase();
  const { data: duplicateStudents, error: duplicateError } = await supabase
    .from("students")
    .select("id")
    .ilike("email", email)
    .neq("id", studentId)
    .limit(1);

  if (duplicateError) return json("بررسی ایمیل هنرجو انجام نشد؛ دوباره تلاش کنید.", 500);
  if (duplicateStudents?.length) {
    return json("این ایمیل در پرونده هنرجوی دیگری هم ثبت شده است. برای جلوگیری از اتصال اشتباه، ابتدا ایمیل‌ها را اصلاح کنید.", 409);
  }

  let secretKey: string | undefined;
  try {
    const { env } = getCloudflareContext();
    secretKey = (env as typeof env & WorkerSecrets).SUPABASE_SECRET_KEY;
  } catch {
    return json("تنظیمات امن ساخت لینک در Worker کامل نشده است.", 503);
  }

  if (!secretKey) {
    return json("کلید محرمانه Supabase در تنظیمات Worker ثبت نشده است؛ ساخت لینک فعلاً غیرفعال است.", 503);
  }

  const { url } = getSupabasePublicEnv();
  const admin = createSupabaseAdminClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });

  let linkType: "invite" | "magiclink" = "invite";
  let generated = await admin.auth.admin.generateLink({ type: "invite", email });

  if (generated.error && /already|registered|exists|email_exists/i.test(generated.error.message)) {
    linkType = "magiclink";
    generated = await admin.auth.admin.generateLink({ type: "magiclink", email });
  }

  if (generated.error) {
    return json("ساخت لینک ورود انجام نشد. وضعیت ایمیل و تنظیمات Auth را بررسی کنید.", 502);
  }

  const authUser = generated.data.user;
  const tokenHash = generated.data.properties?.hashed_token;
  if (!authUser?.id || !tokenHash) {
    return json("سرویس احراز هویت لینک معتبر برنگرداند. دوباره تلاش کنید.", 502);
  }

  const { data: assignments, error: assignmentError } = await admin
    .from("app_user_roles")
    .select("role_id")
    .eq("user_id", authUser.id);

  if (assignmentError) return json("بررسی نقش حساب هنرجو انجام نشد.", 500);

  const roleIds = (assignments ?? []).map((item) => item.role_id);
  if (roleIds.length) {
    const { data: roles, error: rolesError } = await admin
      .from("app_roles")
      .select("code")
      .in("id", roleIds);

    if (rolesError) return json("بررسی نقش حساب هنرجو انجام نشد.", 500);
    if ((roles ?? []).some((role) => role.code !== "student")) {
      return json("این ایمیل به حساب مدیریتی یا کارمندی تعلق دارد و نمی‌توان آن را به هنرجو تبدیل کرد.", 409);
    }
  }

  const { data: existingLink, error: existingLinkError } = await admin
    .from("students")
    .select("id")
    .eq("auth_user_id", authUser.id)
    .maybeSingle();

  if (existingLinkError) return json("بررسی اتصال حساب انجام نشد.", 500);
  if (existingLink && existingLink.id !== studentId) {
    return json("این حساب قبلاً به پرونده هنرجوی دیگری متصل شده است.", 409);
  }

  const appMetadata = {
    ...(authUser.app_metadata ?? {}),
    student_invite_id: studentId,
    student_invite_kind: linkType
  };

  const { error: metadataError } = await admin.auth.admin.updateUserById(authUser.id, {
    app_metadata: appMetadata
  });

  if (metadataError) return json("ثبت امن اطلاعات دعوت انجام نشد. دوباره تلاش کنید.", 502);

  const invitationUrl = new URL("/auth/callback", requestUrl.origin);
  invitationUrl.searchParams.set("token_hash", tokenHash);
  invitationUrl.searchParams.set("type", linkType);

  return NextResponse.json({
    message: linkType === "invite"
      ? "لینک فعال‌سازی اختصاصی ساخته شد. آن را فقط در اختیار همین هنرجو قرار دهید."
      : "لینک ورود امن برای حساب موجود ساخته شد. آن را فقط در اختیار صاحب همین ایمیل قرار دهید.",
    inviteUrl: invitationUrl.toString(),
    linkType
  }, {
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}
