import { withSupabase } from "npm:@supabase/server@1.10.0";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(withSupabase({ auth: "none" }, async (request, ctx) => {
  const reply = (message: string, status: number, extra: Record<string, unknown> = {}) =>
    Response.json({ message, ...extra }, {
      status,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
    });

  if (request.method !== "POST") return reply("روش درخواست معتبر نیست.", 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1]?.trim() ?? "";
  if (!accessToken) return reply("نشست ورود معتبر نیست؛ دوباره وارد پنل شوید.", 401);

  // Verify the user JWT through Supabase Auth itself, then use that same JWT
  // for permission checks. The endpoint remains protected even though the
  // platform-level JWT gate is disabled for this function.
  const userClient = createClient(ctx.supabase.supabaseUrl, ctx.supabase.supabaseKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !authData.user) return reply("نشست ورود معتبر نیست؛ دوباره وارد پنل شوید.", 401);

  let body: { studentId?: unknown };
  try { body = await request.json(); }
  catch { return reply("اطلاعات ارسالی معتبر نیست.", 400); }

  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) {
    return reply("شناسه هنرجو معتبر نیست.", 400);
  }

  const [{ data: canUpdate, error: updatePermissionError }, { data: canCreate, error: createPermissionError }] = await Promise.all([
    userClient.rpc("has_permission", { required_permission: "students.update" }),
    userClient.rpc("has_permission", { required_permission: "students.create" })
  ]);
  if (updatePermissionError || createPermissionError) return reply("بررسی دسترسی ساخت لینک انجام نشد.", 403);

  const { data: student, error: studentError } = await userClient
    .from("students")
    .select("id,student_code,status,auth_user_id,created_by")
    .eq("id", studentId)
    .maybeSingle();

  if (studentError || !student) return reply("پرونده هنرجو پیدا نشد.", 404);
  // A manager with students.create may issue the first invitation only for a
  // student record they just created. Existing records still require update access.
  const mayInvite = canUpdate === true || (canCreate === true && student.created_by === authData.user.id);
  if (!mayInvite) return reply("دسترسی ساخت لینک هنرجو را ندارید.", 403);
  if (student.status !== "active") return reply("فقط برای هنرجوی فعال می‌توان لینک ساخت.", 409);
  if (student.auth_user_id) return reply("این هنرجو قبلاً حساب اختصاصی دارد.", 409);
  if (!/^STU-[A-Z0-9]{8}$/i.test(student.student_code)) return reply("کد هنرجویی معتبر نیست.", 409);

  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const token = btoa(Array.from(random, byte => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

  const { error: invitationError } = await ctx.supabaseAdmin.rpc("create_student_invitation", {
    p_student_id: studentId,
    p_token_hash: tokenHash,
    p_expires_at: expiresAt,
    p_created_by: authData.user.id
  });
  if (invitationError) {
    return reply("ثبت دعوت‌نامه در پایگاه داده انجام نشد. دوباره تلاش کنید.", 409);
  }

  return reply("لینک فعال‌سازی ۴۸ ساعته ساخته شد.", 200, { token, expiresAt });
}));
