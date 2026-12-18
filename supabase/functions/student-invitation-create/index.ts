import { withSupabase } from "npm:@supabase/server@1.10.0";

Deno.serve(withSupabase({ auth: "user" }, async (request, ctx) => {
  if (request.method !== "POST") return Response.json({ message: "روش درخواست معتبر نیست." }, { status: 405 });
  let body: { studentId?: unknown };
  try { body = await request.json(); } catch { return Response.json({ message: "اطلاعات ارسالی معتبر نیست." }, { status: 400 }); }
  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) return Response.json({ message: "شناسه هنرجو معتبر نیست." }, { status: 400 });
  const userId = typeof ctx.userClaims?.sub === "string" ? ctx.userClaims.sub : "";
  if (!userId) return Response.json({ message: "برای ادامه وارد پنل شوید." }, { status: 401 });
  const { data: allowed, error: permissionError } = await ctx.supabase.rpc("has_permission", { required_permission: "students.update" });
  if (permissionError || allowed !== true) return Response.json({ message: "دسترسی ساخت لینک هنرجو را ندارید." }, { status: 403 });
  const { data: student, error: studentError } = await ctx.supabase.from("students").select("id,student_code,status,auth_user_id").eq("id", studentId).maybeSingle();
  if (studentError || !student) return Response.json({ message: "پرونده هنرجو پیدا نشد." }, { status: 404 });
  if (student.status !== "active" || student.auth_user_id || !/^STU-[A-Z0-9]{8}$/i.test(student.student_code)) return Response.json({ message: "پرونده هنرجو شرایط ساخت لینک را ندارد." }, { status: 409 });
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const token = btoa(Array.from(random, byte => String.fromCharCode(byte)).join("")).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const { error } = await ctx.supabaseAdmin.rpc("create_student_invitation", { p_student_id: studentId, p_token_hash: tokenHash, p_expires_at: expiresAt, p_created_by: userId });
  if (error) return Response.json({ message: "ساخت لینک انجام نشد." }, { status: 409 });
  return Response.json({ message: "لینک فعال‌سازی ۴۸ ساعته ساخته شد.", token, expiresAt }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}));
