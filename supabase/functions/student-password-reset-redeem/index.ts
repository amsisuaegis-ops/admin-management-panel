import { withSupabase } from "npm:@supabase/server@1.10.0";

Deno.serve(withSupabase({ auth: "none" }, async (request, ctx) => {
  const reply = (message: string, status: number) =>
    Response.json({ message }, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  if (request.method !== "POST") return reply("روش درخواست معتبر نیست.", 405);

  let body: { token?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return reply("اطلاعات ارسالی معتبر نیست.", 400); }
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return reply("لینک بازنشانی معتبر نیست یا منقضی شده است.", 400);
  if (password.length < 8 || password.length > 128) return reply("گذرواژه باید بین ۸ تا ۱۲۸ نویسه باشد.", 400);

  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const { data: claimed, error: claimError } = await ctx.supabaseAdmin.rpc("claim_student_password_reset", {
    p_token_hash: tokenHash
  });
  if (claimError || !claimed?.length) return reply("لینک بازنشانی معتبر نیست، قبلاً استفاده شده یا منقضی شده است.", 410);

  const { error: updateError } = await ctx.supabaseAdmin.auth.admin.updateUserById(claimed[0].auth_user_id, { password });
  if (updateError) return reply("بازنشانی گذرواژه انجام نشد. از مدیریت مجموعه لینک تازه دریافت کنید.", 409);

  return reply("گذرواژه با موفقیت تغییر کرد. اکنون با کد هنرجویی و گذرواژه جدید وارد شوید.", 200);
}));
