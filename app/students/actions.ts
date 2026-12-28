"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

type ActionResult = { success?: string; error?: string; inviteToken?: string; inviteError?: string };

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveStudent(formData: FormData): Promise<ActionResult> {
  const id = readText(formData, "id");
  const firstName = readText(formData, "first_name");
  const lastName = readText(formData, "last_name");
  const phone = readText(formData, "phone");
  const birthDate = readText(formData, "birth_date");
  const emergencyName = readText(formData, "emergency_contact_name");
  const emergencyPhone = readText(formData, "emergency_contact_phone");
  const status = readText(formData, "status");
  const notes = readText(formData, "notes");

  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { error: "شناسه هنرجو معتبر نیست." };
  if (!firstName || firstName.length > 80) return { error: "نام باید بین ۱ تا ۸۰ نویسه باشد." };
  if (!lastName || lastName.length > 100) return { error: "نام خانوادگی باید بین ۱ تا ۱۰۰ نویسه باشد." };
  if (!/^[0-9+() -]{7,24}$/.test(phone)) return { error: "شماره تماس معتبر نیست." };
  if (birthDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return { error: "تاریخ تولد معتبر نیست." };
    const parsedBirthDate = new Date(`${birthDate}T00:00:00.000Z`);
    if (Number.isNaN(parsedBirthDate.getTime()) || parsedBirthDate.toISOString().slice(0, 10) !== birthDate) return { error: "تاریخ تولد معتبر نیست." };
  }
  if (emergencyPhone && !/^[0-9+() -]{7,24}$/.test(emergencyPhone)) return { error: "شماره تماس اضطراری معتبر نیست." };
  if (emergencyName.length > 120 || notes.length > 2000) return { error: "طول یکی از فیلدها بیش از حد مجاز است." };
  if (!["active", "paused", "graduated"].includes(status)) return { error: "وضعیت انتخاب‌شده معتبر نیست." };

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub;
  if (authError || typeof userId !== "string") return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." };

  const permission = id ? "students.update" : "students.create";
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: permission
  });
  if (permissionError || allowed !== true) return { error: "برای این عملیات دسترسی لازم را ندارید." };

  const values = {
    first_name: firstName,
    last_name: lastName,
    phone,
    birth_date: birthDate || null,
    emergency_contact_name: emergencyName || null,
    emergency_contact_phone: emergencyPhone || null,
    status: status as "active" | "paused" | "graduated",
    notes: notes || null
  };

  if (id) {
    const { data, error } = await supabase.from("students").update(values).eq("id", id).select("id").maybeSingle();
    if (error) return { error: "ذخیره تغییرات انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
    if (!data) return { error: "هنرجو پیدا نشد یا دسترسی ویرایش آن را ندارید." };
  } else {
    const { data: createdStudent, error } = await supabase.from("students").insert({
      ...values,
      created_by: userId
    }).select("id").single();
    if (error || !createdStudent) return { error: "ثبت هنرجو انجام نشد. ممکن است شماره تماس یا اطلاعات واردشده تکراری یا نامعتبر باشد." };

    // Create the one-time activation invitation as part of the registration flow.
    // If the invitation service is temporarily unavailable, keep the student record
    // and let the manager retry from the student card.
    if (values.status === "active") {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) {
        revalidatePath("/students");
        revalidatePath("/");
        return { success: "پرونده هنرجو ثبت شد، اما نشست برای ساخت لینک فعال‌سازی در دسترس نبود.", inviteError: "از کارت هنرجو دوباره لینک فعال‌سازی را بسازید." };
      }

      try {
        const { url, publishableKey } = getSupabasePublicEnv();
        const inviteResponse = await fetch(`${url}/functions/v1/student-invitation-create`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: publishableKey,
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({ studentId: createdStudent.id })
        });
        const inviteResult = await inviteResponse.json().catch(() => ({})) as { token?: string };
        if (inviteResponse.ok && inviteResult.token) {
          revalidatePath("/students");
          revalidatePath("/");
          return { success: "هنرجو ثبت شد و لینک فعال‌سازی اختصاصی آماده است.", inviteToken: inviteResult.token };
        }
      } catch {
        // The student row is already committed; do not report the whole operation as failed.
      }
      revalidatePath("/students");
      revalidatePath("/");
      return { success: "پرونده هنرجو ثبت شد، اما ساخت لینک فعال‌سازی کامل نشد.", inviteError: "از کارت همین هنرجو گزینه «ساخت لینک فعال‌سازی» را بزنید." };
    }
  }

  revalidatePath("/students");
  revalidatePath("/");
  return { success: id ? "پرونده هنرجو به‌روزرسانی شد." : "هنرجوی جدید ثبت شد." };
}

