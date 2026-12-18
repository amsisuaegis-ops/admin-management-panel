"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type ActionResult = { success?: string; error?: string };
const uuidPattern = /^[0-9a-f-]{36}$/i;

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function getAuthorizedClient(permission: string) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." } as const;
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: permission
  });
  if (permissionError || allowed !== true) return { error: "برای این عملیات دسترسی لازم را ندارید." } as const;
  return { supabase: supabase as unknown as SupabaseClient, user: authData.user } as const;
}

export async function saveAnnouncement(formData: FormData): Promise<ActionResult> {
  const id = readText(formData, "id");
  const title = readText(formData, "title");
  const body = readText(formData, "body");
  const status = readText(formData, "status");

  if (id && !uuidPattern.test(id)) return { error: "شناسه اعلان معتبر نیست." };
  if (title.length < 2 || title.length > 120) return { error: "عنوان اعلان باید بین ۲ تا ۱۲۰ نویسه باشد." };
  if (body.length < 2 || body.length > 5000) return { error: "متن اعلان باید بین ۲ تا ۵۰۰۰ نویسه باشد." };
  if (!["draft", "published"].includes(status)) return { error: "وضعیت اعلان معتبر نیست." };

  const auth = await getAuthorizedClient(id ? "announcements.update" : "announcements.create");
  if ("error" in auth) return { error: auth.error };

  let publishedAt: string | null = null;
  if (status === "published") {
    if (id) {
      const { data: existing, error } = await auth.supabase
        .from("announcements")
        .select("published_at")
        .eq("id", id)
        .maybeSingle();
      if (error || !existing) return { error: "اعلان پیدا نشد یا دسترسی ویرایش آن را ندارید." };
      publishedAt = existing.published_at ?? new Date().toISOString();
    } else {
      publishedAt = new Date().toISOString();
    }
  }

  const values = { title, body, status, published_at: publishedAt };
  const result = id
    ? await auth.supabase.from("announcements").update(values).eq("id", id).select("id").maybeSingle()
    : await auth.supabase.from("announcements").insert({ ...values, created_by: auth.user.id }).select("id").maybeSingle();

  if (result.error) return { error: "ذخیره اعلان انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
  if (!result.data) return { error: "اعلان پیدا نشد یا اجازه ویرایش آن را ندارید." };
  revalidatePath("/announcements");
  return { success: id ? "اعلان به‌روزرسانی شد." : "اعلان ثبت شد." };
}

export async function archiveAnnouncement(id: string): Promise<ActionResult> {
  if (!uuidPattern.test(id)) return { error: "شناسه اعلان معتبر نیست." };
  const auth = await getAuthorizedClient("announcements.update");
  if ("error" in auth) return { error: auth.error };
  const { data, error } = await auth.supabase
    .from("announcements")
    .update({ status: "archived" })
    .eq("id", id)
    .neq("status", "archived")
    .select("id")
    .maybeSingle();
  if (error) return { error: "بایگانی اعلان انجام نشد؛ دوباره تلاش کنید." };
  if (!data) return { error: "اعلان پیدا نشد یا قبلاً بایگانی شده است." };
  revalidatePath("/announcements");
  return { success: "اعلان بایگانی شد؛ سابقه آن حذف نشده است." };
}
