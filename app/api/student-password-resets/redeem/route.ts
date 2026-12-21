import { NextResponse } from "next/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== requestUrl.origin) {
    return NextResponse.json({ message: "درخواست نامعتبر است." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  let body: { token?: unknown; password?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست." }, { status: 400 });
  }
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || password.length < 8 || password.length > 128) {
    return NextResponse.json({ message: "لینک یا گذرواژه معتبر نیست." }, { status: 400 });
  }
  const { url, publishableKey } = getSupabasePublicEnv();
  let edgeResponse: Response;
  try {
    edgeResponse = await fetch(`${url}/functions/v1/student-password-reset-redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: publishableKey },
      body: JSON.stringify({ token, password })
    });
  } catch {
    return NextResponse.json({ message: "ارتباط با سرویس بازنشانی برقرار نشد." }, { status: 502 });
  }
  const result = await edgeResponse.json().catch(() => ({})) as { message?: string };
  return NextResponse.json({ message: result.message || "بازنشانی انجام نشد." }, {
    status: edgeResponse.status || 502,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
  });
}
