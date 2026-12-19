"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = { success?: string; error?: string };

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function validUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function authorized(permission: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." } as const;
  const [permissionResult, readResult] = await Promise.all([
    supabase.rpc("has_permission", { required_permission: permission }),
    supabase.rpc("has_permission", { required_permission: "enrollment_requests.read" })
  ]);
  if (readResult.error || readResult.data !== true) {
    return { error: "برای مشاهده و انجام عملیات روی درخواست‌ها مجوز لازم را ندارید." } as const;
  }
  if (permissionResult.error || permissionResult.data !== true) {
    return { error: "برای این عملیات دسترسی لازم را ندارید." } as const;
  }
  return { supabase, user: data.user } as const;
}

export async function createEnrollmentRequest(formData: FormData): Promise<ActionResult> {
  const firstName = readText(formData, "first_name");
  const lastName = readText(formData, "last_name");
  const phone = readText(formData, "phone");
  const email = readText(formData, "email").toLowerCase();
  const styleId = readText(formData, "preferred_style_id");
  const classId = readText(formData, "requested_class_id");
  const notes = readText(formData, "notes");

  if (!firstName || firstName.length > 80) return { error: "نام باید بین ۱ تا ۸۰ نویسه باشد." };
  if (!lastName || lastName.length > 100) return { error: "نام خانوادگی باید بین ۱ تا ۱۰۰ نویسه باشد." };
  if (!/^[0-9+() -]{7,24}$/.test(phone)) return { error: "شماره تماس معتبر نیست." };
  if (email && (email.length > 254 || !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email))) {
    return { error: "نشانی ایمیل معتبر نیست." };
  }
  if (styleId && !validUuid(styleId)) return { error: "سبک ورزشی انتخاب‌شده معتبر نیست." };
  if (classId && !validUuid(classId)) return { error: "کلاس انتخاب‌شده معتبر نیست." };
  if (notes.length > 2000) return { error: "توضیحات نباید بیشتر از ۲۰۰۰ نویسه باشد." };

  const auth = await authorized("enrollment_requests.create");
  if ("error" in auth) return { error: auth.error };

  const { error } = await auth.supabase.from("enrollment_requests").insert({
    first_name: firstName,
    last_name: lastName,
    phone,
    email: email || null,
    preferred_style_id: styleId || null,
    requested_class_id: classId || null,
    notes: notes || null,
    created_by: auth.user.id
  });

  if (error) {
    return { error: error.code === "23503"
      ? "سبک یا کلاس انتخاب‌شده دیگر در دسترس نیست."
      : "ثبت درخواست انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
  }

  revalidatePath("/enrollment-requests");
  revalidatePath("/");
  return { success: "درخواست ثبت‌نام با وضعیت «در انتظار بررسی» ثبت شد." };
}

export async function updateEnrollmentRequestStatus(
  requestId: string,
  status: "pending" | "reviewing" | "accepted" | "rejected"
): Promise<ActionResult> {
  if (!validUuid(requestId)) return { error: "شناسه درخواست معتبر نیست." };
  if (!["pending", "reviewing", "accepted", "rejected"].includes(status)) {
    return { error: "وضعیت انتخاب‌شده معتبر نیست." };
  }

  const auth = await authorized("enrollment_requests.update");
  if ("error" in auth) return { error: auth.error };

  const { error } = await auth.supabase.rpc("review_enrollment_request", {
    p_request_id: requestId,
    p_status: status
  });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("تغییر وضعیت")) return { error: "این تغییر وضعیت از مرحله فعلی مجاز نیست؛ فهرست را تازه‌سازی کنید." };
    if (message.includes("پیدا نشد")) return { error: "درخواست پیدا نشد." };
    if (message.includes("مجوز کافی ندارید")) return { error: "مجوز بررسی درخواست را ندارید." };
    return { error: "تغییر وضعیت درخواست انجام نشد؛ دوباره تلاش کنید." };
  }

  revalidatePath("/enrollment-requests");
  return { success: "وضعیت درخواست به‌روزرسانی شد." };
}

export async function convertEnrollmentRequest(requestId: string): Promise<ActionResult> {
  if (!validUuid(requestId)) return { error: "شناسه درخواست معتبر نیست." };
  const auth = await authorized("enrollment_requests.update");
  if ("error" in auth) return { error: auth.error };

  const { data, error } = await auth.supabase.rpc("convert_enrollment_request", {
    p_request_id: requestId
  });

  if (error || !data) {
    const message = error?.message ?? "";
    if (message.includes("ابتدا باید درخواست را تأیید کنید")) return { error: "ابتدا درخواست را تأیید کنید." };
    if (message.includes("ظرفیت کلاس تکمیل شده است")) return { error: "ظرفیت کلاس انتخاب‌شده تکمیل است؛ ابتدا درخواست را ویرایش یا کلاس دیگری انتخاب کنید." };
    if (message.includes("برای این عملیات") || message.includes("مجوز کافی ندارید")) return { error: "مجوز لازم برای ساخت پرونده یا ثبت در کلاس را ندارید." };
    return { error: "تبدیل درخواست انجام نشد؛ وضعیت درخواست، مجوزها و ظرفیت کلاس را بررسی کنید." };
  }

  revalidatePath("/enrollment-requests");
  revalidatePath("/students");
  revalidatePath("/classes");
  revalidatePath("/");
  return { success: "پرونده هنرجو ساخته شد و درخواست به سوابق تبدیل‌شده منتقل شد." };
}

export async function updateEnrollmentRequest(
  requestId: string,
  formData: FormData
): Promise<ActionResult> {
  if (!validUuid(requestId)) return { error: "شناسه درخواست معتبر نیست." };

  const firstName = readText(formData, "first_name");
  const lastName = readText(formData, "last_name");
  const phone = readText(formData, "phone");
  const email = readText(formData, "email").toLowerCase();
  const styleId = readText(formData, "preferred_style_id");
  const classId = readText(formData, "requested_class_id");
  const notes = readText(formData, "notes");

  if (!firstName || firstName.length > 80) return { error: "نام باید بین ۱ تا ۸۰ نویسه باشد." };
  if (!lastName || lastName.length > 100) return { error: "نام خانوادگی باید بین ۱ تا ۱۰۰ نویسه باشد." };
  if (!/^[0-9+() -]{7,24}$/.test(phone)) return { error: "شماره تماس معتبر نیست." };
  if (email && (email.length > 254 || !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email))) {
    return { error: "نشانی ایمیل معتبر نیست." };
  }
  if (styleId && !validUuid(styleId)) return { error: "سبک ورزشی انتخاب‌شده معتبر نیست." };
  if (classId && !validUuid(classId)) return { error: "کلاس انتخاب‌شده معتبر نیست." };
  if (notes.length > 2000) return { error: "توضیحات نباید بیشتر از ۲۰۰۰ نویسه باشد." };

  const auth = await authorized("enrollment_requests.update");
  if ("error" in auth) return { error: auth.error };

  const { data, error } = await auth.supabase
    .from("enrollment_requests")
    .update({
      first_name: firstName,
      last_name: lastName,
      phone,
      email: email || null,
      preferred_style_id: styleId || null,
      requested_class_id: classId || null,
      notes: notes || null
    })
    .eq("id", requestId)
    .neq("status", "converted")
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: error.code === "23503"
      ? "سبک یا کلاس انتخاب‌شده دیگر در دسترس نیست."
      : "ویرایش درخواست انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
  }
  if (!data) return { error: "درخواست پیدا نشد یا قبلاً به پرونده هنرجو تبدیل شده است." };

  revalidatePath("/enrollment-requests");
  return { success: "اطلاعات درخواست به‌روزرسانی شد." };
}
