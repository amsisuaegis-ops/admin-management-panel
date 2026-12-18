import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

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
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(studentId)) return json("شناسه هنرجو معتبر نیست.", 400);

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return json("برای ادامه وارد پنل شوید.", 401);
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: "students.update" });
  if (permissionError || allowed !== true) return json("دسترسی ساخت لینک هنرجو را ندارید.", 403);
  const { data: student, error: studentError } = await supabase.from("students").select("id,student_code,status,auth_user_id").eq("id", studentId).maybeSingle();
  if (studentError || !student) return json("پرونده هنرجو پیدا نشد.", 404);
  if (student.status !== "active") return json("فقط برای هنرجوی فعال می‌توان لینک ساخت.", 409);
  if (student.auth_user_id) return json("این هنرجو قبلاً حساب اختصاصی دارد.", 409);
  if (!/^STU-[A-Z0-9]{8}$/i.test(student.student_code)) return json("کد هنرجویی معتبر نیست.", 409);

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionError || !accessToken) return json("نشست ورود معتبر نیست؛ دوباره وارد پنل شوید.", 401);
  const { url, publishableKey } = getSupabasePublicEnv();
  let edgeResponse: Response;
  try {
    edgeResponse = await fetch(`${url}/functions/v1/student-invitation-create`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: publishableKey, Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ studentId })
    });
  } catch { return json("ارتباط با سرویس فعال‌سازی برقرار نشد.", 502); }

  const result = await edgeResponse.json().catch(() => ({})) as { message?: string; token?: string; expiresAt?: string };
  if (!edgeResponse.ok || !result.token || !result.expiresAt) return json(result.message || "ساخت لینک انجام نشد.", edgeResponse.status || 502);
  const inviteUrl = new URL("/activate-student", origin.origin);
  inviteUrl.searchParams.set("token", result.token);
  return json("لینک فعال‌سازی ۴۸ ساعته ساخته شد. لینک قبلی این هنرجو باطل شده است.", 200, { inviteUrl: inviteUrl.toString(), expiresAt: result.expiresAt });
}
