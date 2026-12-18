import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

type WorkerSecrets = {
  SUPABASE_SECRET_KEY?: string;
};

function redirectNoStore(url: URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function rejectInvite(
  supabase: Awaited<ReturnType<typeof createClient>>,
  origin: string,
  reason: string
) {
  await supabase.auth.signOut();
  const destination = new URL("/login", origin);
  destination.searchParams.set("error", reason);
  return redirectNoStore(destination);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const tokenType = requestUrl.searchParams.get("type");

  if (tokenHash) {
    if (tokenType !== "invite" && tokenType !== "magiclink") {
      return redirectNoStore(new URL("/login?error=invalid_invite", requestUrl.origin));
    }

    const supabase = await createClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: tokenType
    });

    if (verifyError) return rejectInvite(supabase, requestUrl.origin, "expired_invite");

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return rejectInvite(supabase, requestUrl.origin, "invalid_invite");
    }

    const studentId = authData.user.app_metadata?.student_invite_id;
    const inviteKind = authData.user.app_metadata?.student_invite_kind;
    if (!isUuid(studentId) || inviteKind !== tokenType) {
      return rejectInvite(supabase, requestUrl.origin, "invalid_invite");
    }

    let secretKey: string | undefined;
    try {
      const { env } = getCloudflareContext();
      secretKey = (env as typeof env & WorkerSecrets).SUPABASE_SECRET_KEY;
    } catch {
      return rejectInvite(supabase, requestUrl.origin, "invite_setup");
    }

    if (!secretKey) return rejectInvite(supabase, requestUrl.origin, "invite_setup");

    const { url } = getSupabasePublicEnv();
    const admin = createSupabaseAdminClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    });

    const { data: userResult, error: userLookupError } = await admin.auth.admin.getUserById(authData.user.id);
    const invitedUser = userResult?.user;
    const email = invitedUser?.email?.trim().toLowerCase();

    if (userLookupError || !invitedUser || !email || !invitedUser.email_confirmed_at) {
      return rejectInvite(supabase, requestUrl.origin, "email_not_verified");
    }

    const { data: student, error: studentError } = await admin
      .from("students")
      .select("id,email,status,auth_user_id")
      .eq("id", studentId)
      .maybeSingle();

    if (studentError || !student) {
      return rejectInvite(supabase, requestUrl.origin, "student_not_found");
    }

    if (student.status !== "active" || student.email?.trim().toLowerCase() !== email) {
      return rejectInvite(supabase, requestUrl.origin, "student_email_mismatch");
    }

    const { data: otherStudent, error: otherStudentError } = await admin
      .from("students")
      .select("id")
      .eq("auth_user_id", invitedUser.id)
      .maybeSingle();

    if (otherStudentError || (otherStudent && otherStudent.id !== studentId)) {
      return rejectInvite(supabase, requestUrl.origin, "account_already_linked");
    }

    const { data: assignments, error: assignmentsError } = await admin
      .from("app_user_roles")
      .select("role_id")
      .eq("user_id", invitedUser.id);

    if (assignmentsError) return rejectInvite(supabase, requestUrl.origin, "student_setup");

    const roleIds = (assignments ?? []).map((item) => item.role_id);
    let roleCodes: string[] = [];
    if (roleIds.length) {
      const { data: roles, error: rolesError } = await admin
        .from("app_roles")
        .select("code")
        .in("id", roleIds);

      if (rolesError) return rejectInvite(supabase, requestUrl.origin, "student_setup");
      roleCodes = (roles ?? []).map((role) => role.code);
    }

    if (roleCodes.some((code) => code !== "student")) {
      return rejectInvite(supabase, requestUrl.origin, "account_role_conflict");
    }

    let linkedNow = false;
    if (student.auth_user_id !== invitedUser.id) {
      if (student.auth_user_id) {
        return rejectInvite(supabase, requestUrl.origin, "student_already_linked");
      }

      const { data: linkedStudent, error: linkError } = await admin
        .from("students")
        .update({ auth_user_id: invitedUser.id })
        .eq("id", studentId)
        .is("auth_user_id", null)
        .select("id")
        .maybeSingle();

      if (linkError || !linkedStudent) {
        return rejectInvite(supabase, requestUrl.origin, "student_already_linked");
      }
      linkedNow = true;
    }

    if (!roleCodes.includes("student")) {
      const { data: studentRole, error: studentRoleError } = await admin
        .from("app_roles")
        .select("id")
        .eq("code", "student")
        .maybeSingle();

      if (studentRoleError || !studentRole) {
        if (linkedNow) {
          await admin.from("students").update({ auth_user_id: null }).eq("id", studentId).eq("auth_user_id", invitedUser.id);
        }
        return rejectInvite(supabase, requestUrl.origin, "student_setup");
      }

      const { error: roleInsertError } = await admin
        .from("app_user_roles")
        .insert({ user_id: invitedUser.id, role_id: studentRole.id, granted_by: null });

      if (roleInsertError) {
        if (linkedNow) {
          await admin.from("students").update({ auth_user_id: null }).eq("id", studentId).eq("auth_user_id", invitedUser.id);
        }
        return rejectInvite(supabase, requestUrl.origin, "student_setup");
      }
    }

    const appMetadata = { ...(invitedUser.app_metadata ?? {}) };
    delete appMetadata.student_invite_id;
    delete appMetadata.student_invite_kind;
    await admin.auth.admin.updateUserById(invitedUser.id, { app_metadata: appMetadata });

    const destination = tokenType === "invite" ? "/set-password" : "/my-training";
    return redirectNoStore(new URL(destination, requestUrl.origin));
  }

  const code = requestUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return redirectNoStore(new URL("/", requestUrl.origin));
  }

  return redirectNoStore(new URL("/login?error=auth_callback", requestUrl.origin));
}
