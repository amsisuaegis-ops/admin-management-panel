import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
type WorkerSecrets = { SUPABASE_SECRET_KEY?: string };

function json(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ message, ...extra }, {
    status,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }
  });
}

export async function POST(request: Request, context: { params: Promise<{ studentId: string }> }) {
  const origin = new URL(request.url);
  if (request.headers.get("origin") !== origin.origin) return json("درخواست نامعتبر است.", 403);

  const { studentId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) {
    return json("شناسه هنرجو معتبر نیست.", 400);
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return json("برای ادامه وارد پنل شوید.", 401);

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "students.update"
  });
  if (permissionError || allowed !== true) return json("دسترسی ساخت لینک هنرجو را ندارید.", 403);

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id,student_code,status,auth_user_id")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError || !student) return json("پرونده هنرجو پیدا نشد.", 404);
  if (student.status !== "active") return json("فقط برای هنرجوی فعال می‌توان لینک ساخت.", 409);
  if (student.auth_user_id) return json("این هنرجو قبلاً حساب اختصاصی دارد.", 409);
  if (!/^STU-[A-Z0-9]{8}$/i.test(student.student_code)) return json("کد هنرجویی معتبر نیست.", 409);

  let secret: string | undefined;
  try {
    const { env } = getCloudflareContext();
    secret = (env as typeof env & WorkerSecrets).SUPABASE_SECRET_KEY;
  } catch { return json("تنظیمات امن سرور کامل نیست.", 503); }
  if (!secret) return json("کلید محرمانه Supabase در تنظیمات Worker ثبت نشده است.", 503);

  const { url } = getSupabasePublicEnv();
  const admin = createSupabaseAdminClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });

  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const token = btoa(Array.from(random, byte => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

  const { error: inviteError } = await admin.rpc("create_student_invitation", {
    p_student_id: studentId,
    p_token_hash: tokenHash,
    p_expires_at: expiresAt,
    p_created_by: auth.user.id
  });
  if (inviteError) return json("ساخت لینک انجام نشد. وضعیت پرونده یا تنظیمات پایگاه داده را بررسی کنید.", 409);

  const inviteUrl = new URL("/activate-student", origin.origin);
  inviteUrl.searchParams.set("token", token);
  return json("لینک فعال‌سازی ۴۸ ساعته ساخته شد. لینک قبلی این هنرجو باطل شده است.", 200, {
    inviteUrl: inviteUrl.toString(),
    expiresAt
  });
}
