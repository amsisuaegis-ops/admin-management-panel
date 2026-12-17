"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = { success?: string; error?: string };

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function getAuthorizedClient(permission: string) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." } as const;

  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: permission
  });
  if (permissionError || allowed !== true) return { error: "برای این عملیات دسترسی لازم را ندارید." } as const;
  return { supabase, user: authData.user } as const;
}

export async function saveTerm(formData: FormData): Promise<ActionResult> {
  const id = readText(formData, "id");
  const code = readText(formData, "code").toUpperCase();
  const name = readText(formData, "name");
  const description = readText(formData, "description");
  const startDate = readText(formData, "start_date");
  const endDate = readText(formData, "end_date");
  const status = readText(formData, "status");

  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { error: "شناسه ترم معتبر نیست." };
  if (!/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(code)) return { error: "کد ترم باید ۲ تا ۳۲ نویسه و شامل حروف انگلیسی، عدد، خط تیره یا زیرخط باشد." };
  if (name.length < 2 || name.length > 120) return { error: "عنوان ترم باید بین ۲ تا ۱۲۰ نویسه باشد." };
  if (description.length > 1000) return { error: "توضیحات نباید بیشتر از ۱۰۰۰ نویسه باشد." };
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) {
    return { error: "بازه زمانی ترم معتبر نیست؛ تاریخ پایان باید هم‌زمان یا بعد از تاریخ شروع باشد." };
  }
  if (!["draft", "active", "completed", "archived"].includes(status)) return { error: "وضعیت ترم معتبر نیست." };

  const auth = await getAuthorizedClient(id ? "terms.update" : "terms.create");
  if ("error" in auth) return { error: auth.error };

  const values = {
    code,
    name,
    description: description || null,
    start_date: startDate,
    end_date: endDate,
    status: status as "draft" | "active" | "completed" | "archived"
  };

  if (id) {
    const { data, error } = await auth.supabase.from("terms").update(values).eq("id", id).select("id").maybeSingle();
    if (error) {
      return { error: error.code === "23505" ? "این کد ترم قبلاً ثبت شده است." : "ویرایش ترم انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
    }
    if (!data) return { error: "ترم پیدا نشد یا دسترسی ویرایش آن را ندارید." };
  } else {
    const { error } = await auth.supabase.from("terms").insert({
      ...values,
      created_by: auth.user.id
    });
    if (error) {
      return { error: error.code === "23505" ? "این کد ترم قبلاً ثبت شده است." : "ثبت ترم انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
    }
  }

  revalidatePath("/terms");
  revalidatePath("/");
  return { success: id ? "تغییرات ترم ذخیره شد." : "ترم جدید ثبت شد." };
}

export async function archiveTerm(termId: string): Promise<ActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(termId)) return { error: "شناسه ترم معتبر نیست." };
  const auth = await getAuthorizedClient("terms.update");
  if ("error" in auth) return { error: auth.error };

  const { data, error } = await auth.supabase
    .from("terms")
    .update({ status: "archived" })
    .eq("id", termId)
    .neq("status", "archived")
    .select("id")
    .maybeSingle();

  if (error) return { error: "بایگانی ترم انجام نشد؛ دوباره تلاش کنید." };
  if (!data) return { error: "ترم پیدا نشد یا قبلاً بایگانی شده است." };
  revalidatePath("/terms");
  revalidatePath("/");
  return { success: "ترم بایگانی شد؛ سوابق آن حذف نشده‌اند." };
}
