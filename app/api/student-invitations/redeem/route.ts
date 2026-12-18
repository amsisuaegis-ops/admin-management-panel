import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
type WorkerSecrets = { SUPABASE_SECRET_KEY?: string };

function reply(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ message, ...extra }, {
    status,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }
  });
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== requestUrl.origin) return reply("درخواست نامعتبر است.", 403);

  let body: { token?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return reply("اطلاعات ارسالی معتبر نیست.", 400); }

  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return reply("لینک فعال‌سازی معتبر نیست یا منقضی شده است.", 400);
  if (password.length < 8 || password.length > 128) return reply("گذرواژه باید بین ۸ تا ۱۲۸ نویسه باشد.", 400);

  let secret: string | undefined;
  try {
    const { env } = getCloudflareContext();
    secret = (env as typeof env & WorkerSecrets).SUPABASE_SECRET_KEY;
  } catch { return reply("تنظیمات امن سرور کامل نیست.", 503); }
  if (!secret) return reply("سرویس فعال‌سازی هنوز پیکربندی نشده است.", 503);

  const { url } = getSupabasePublicEnv();
  const admin = createSupabaseAdminClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");

  const { data: invitation, error: inviteLookupError } = await admin
    .from("student_invitations")
    .select("student_id,expires_at,consumed_at,revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (inviteLookupError || !invitation || invitation.consumed_at || invitation.revoked_at
    || new Date(invitation.expires_at).getTime() <= Date.now()) {
    return reply("لینک فعال‌سازی معتبر نیست، قبلاً استفاده شده یا منقضی شده است.", 410);
  }

  const { data: student, error: studentError } = await admin
    .from("students")
    .select("id,student_code,first_name,last_name,status,auth_user_id")
    .eq("id", invitation.student_id)
    .maybeSingle();

  if (studentError || !student || student.status !== "active" || student.auth_user_id) {
    return reply("این پرونده دیگر شرایط فعال‌سازی را ندارد. با مدیریت مجموعه تماس بگیرید.", 409);
  }

  const code = String(student.student_code).trim().toLowerCase();
  if (!/^stu-[a-z0-9]{8}$/.test(code)) return reply("کد هنرجویی این پرونده قابل استفاده برای ورود نیست.", 409);
  const internalEmail = code + "@students.nova.invalid";

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    user_metadata: { display_name: student.first_name + " " + student.last_name }
  });

  if (createError || !created.user) {
    return reply("ساخت حساب انجام نشد. ممکن است این کد قبلاً فعال شده باشد؛ با مدیریت تماس بگیرید.", 409);
  }

  const { error: redeemError } = await admin.rpc("redeem_student_invitation", {
    p_token_hash: tokenHash,
    p_user_id: created.user.id
  });

  if (redeemError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return reply("فعال‌سازی کامل نشد؛ لینک ممکن است هم‌زمان استفاده یا باطل شده باشد.", 409);
  }

  return reply("حساب هنرجویی فعال شد.", 200, { studentCode: student.student_code });
}
