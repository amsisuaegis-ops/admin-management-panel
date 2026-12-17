"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { success?: string; error?: string; styleId?: string };
const uuidPattern = /^[0-9a-f-]{36}$/i;

export async function saveSportStyle(formData: FormData): Promise<Result> {
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (id && !uuidPattern.test(id)) return { error: "شناسه سبک معتبر نیست." };
  if (name.length < 2 || name.length > 100) return { error: "نام سبک باید بین ۲ تا ۱۰۰ نویسه باشد." };
  if (description.length > 1000) return { error: "توضیحات بیش از حد مجاز است." };

  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "ابتدا وارد حساب کاربری شوید." };
  const permission = id ? "sports.update" : "sports.create";
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: permission });
  if (permissionError || allowed !== true) return { error: "دسترسی مدیریت سبک‌های ورزشی را ندارید." };

  const values = { name, description: description || null };
  const result = id
    ? await db.from("sports_styles").update(values).eq("id", id).select("id").maybeSingle()
    : await db.from("sports_styles").insert({ ...values, created_by: auth.user.id }).select("id").maybeSingle();
  if (result.error) return { error: result.error.code === "23505" ? "این سبک قبلاً ثبت شده است." : "ذخیره سبک ورزشی انجام نشد." };
  if (!result.data) return { error: "سبک پیدا نشد یا اجازه ویرایش آن را ندارید." };
  revalidatePath("/sports");
  revalidatePath("/exercises");
  revalidatePath("/my-training");
  return { success: id ? "سبک ورزشی به‌روزرسانی شد." : "سبک ورزشی ثبت شد.", styleId: result.data.id };
}

export async function setSportStyleActive(id: string, isActive: boolean): Promise<Result> {
  if (!uuidPattern.test(id)) return { error: "شناسه سبک معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: allowed } = await supabase.rpc("has_permission", { required_permission: "sports.update" });
  if (allowed !== true) return { error: "دسترسی لازم را ندارید." };
  const { data, error } = await db.from("sports_styles").update({ is_active: isActive }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: "تغییر وضعیت سبک انجام نشد." };
  revalidatePath("/sports");
  revalidatePath("/exercises");
  return { success: isActive ? "سبک فعال شد." : "سبک غیرفعال شد." };
}
