import { withSupabase } from "npm:@supabase/server@1.10.0";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(withSupabase({ auth: "none" }, async (request, ctx) => {
  const reply = (message: string, status: number, extra: Record<string, unknown> = {}) =>
    Response.json({ message, ...extra }, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  if (request.method !== "POST") return reply("روش درخواست معتبر نیست.", 405);

  const match = (request.headers.get("Authorization") ?? "").match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1]?.trim() ?? "";
  if (!accessToken) return reply("نشست ورود معتبر نیست؛ دوباره وارد پنل شوید.", 401);

  const userClient = createClient(ctx.supabase.supabaseUrl, ctx.supabase.supabaseKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !authData.user) return reply("نشست ورود معتبر نیست؛ دوباره وارد پنل شوید.", 401);

  let body: { studentId?: unknown };
  try { body = await request.json(); } catch { return reply("اطلاعات ارسالی معتبر نیست.", 400); }
  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) {
    return reply("شناسه هنرجو معتبر نیست.", 400);
  }

  const { data: allowed, error: permissionError } = await userClient.rpc("has_permission", {
    required_permission: "students.update"
  });
  if (permissionError || allowed !== true) return reply("دسترسی بازنشانی گذرواژه را ندارید.", 403);

  const { data: student, error: studentError } = await userClient.from("students")
    .select("id,student_code,status,auth_user_id")
    .eq("id", studentId).maybeSingle();
  if (studentError || !student) return reply("پرونده هنرجو پیدا نشد.", 404);
  if (student.status !== "active" || !student.auth_user_id) return reply("این هنرجو حساب فعال و متصل ندارد.", 409);
  if (!/^STU-[A-Z0-9]{8}$/i.test(student.student_code)) return reply("کد هنرجویی معتبر نیست.", 409);

  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const token = btoa(Array.from(random, byte => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error: revokeError } = await ctx.supabaseAdmin.from("student_password_resets")
    .update({ revoked_at: new Date().toISOString() })
    .eq("student_id", studentId).is("consumed_at", null).is("revoked_at", null);
  if (revokeError) return reply("ابطال لینک‌های قبلی انجام نشد؛ لینک جدید ساخته نشد.", 409);

  const { error: insertError } = await ctx.supabaseAdmin.from("student_password_resets").insert({
    student_id: studentId,
    auth_user_id: student.auth_user_id,
    token_hash: tokenHash,
    created_by: authData.user.id,
    expires_at: expiresAt
  });
  if (insertError) return reply("ثبت درخواست بازنشانی انجام نشد.", 409);

  return reply("لینک بازنشانی ۳۰ دقیقه‌ای ساخته شد. لینک‌های قبلی باطل شدند.", 200, { token, expiresAt });
}));
