import { NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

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

  const { url, publishableKey } = getSupabasePublicEnv();
  let edgeResponse: Response;
  try {
    edgeResponse = await fetch(`${url}/functions/v1/student-invitation-redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: publishableKey },
      body: JSON.stringify({ token, password })
    });
  } catch { return reply("ارتباط با سرویس فعال‌سازی برقرار نشد.", 502); }

  const result = await edgeResponse.json().catch(() => ({})) as { message?: string; studentCode?: string };
  return reply(result.message || (edgeResponse.ok ? "فعال‌سازی انجام شد." : "فعال‌سازی انجام نشد."), edgeResponse.status || 502,
    edgeResponse.ok && result.studentCode ? { studentCode: result.studentCode } : {});
}
