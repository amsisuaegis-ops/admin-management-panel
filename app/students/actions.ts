"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type ActionResult = { success?: string; error?: string };

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveStudent(formData: FormData): Promise<ActionResult> {
  const id = readText(formData, "id");
  const firstName = readText(formData, "first_name");
  const lastName = readText(formData, "last_name");
  const phone = readText(formData, "phone");
  const email = readText(formData, "email").toLowerCase();
  const birthDate = readText(formData, "birth_date");
  const emergencyName = readText(formData, "emergency_contact_name");
  const emergencyPhone = readText(formData, "emergency_contact_phone");
  const status = readText(formData, "status");
  const notes = readText(formData, "notes");

  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return { error: "شناسه هنرجو معتبر نیست." };
  if (!firstName || firstName.length > 80) return { error: "نام باید بین ۱ تا ۸۰ نویسه باشد." };
  if (!lastName || lastName.length > 100) return { error: "نام خانوادگی باید بین ۱ تا ۱۰۰ نویسه باشد." };
  if (!/^[0-9+() -]{7,24}$/.test(phone)) return { error: "شماره تماس معتبر نیست." };
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) return { error: "ایمیل معتبر نیست." };
  if (birthDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return { error: "تاریخ تولد معتبر نیست." };
    const parsedBirthDate = new Date(`${birthDate}T00:00:00.000Z`);
    if (Number.isNaN(parsedBirthDate.getTime()) || parsedBirthDate.toISOString().slice(0, 10) !== birthDate) return { error: "تاریخ تولد معتبر نیست." };
  }
  if (emergencyPhone && !/^[0-9+() -]{7,24}$/.test(emergencyPhone)) return { error: "شماره تماس اضطراری معتبر نیست." };
  if (emergencyName.length > 120 || notes.length > 2000) return { error: "طول یکی از فیلدها بیش از حد مجاز است." };
  if (!["active", "paused", "graduated"].includes(status)) return { error: "وضعیت انتخاب‌شده معتبر نیست." };

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." };

  const permission = id ? "students.update" : "students.create";
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: permission
  });
  if (permissionError || allowed !== true) return { error: "برای این عملیات دسترسی لازم را ندارید." };

  const values = {
    first_name: firstName,
    last_name: lastName,
    phone,
    email: email || null,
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
    const { error } = await supabase.from("students").insert({
      ...values,
      created_by: authData.user.id
    });
    if (error) return { error: "ثبت هنرجو انجام نشد. ممکن است شماره تماس یا اطلاعات واردشده تکراری یا نامعتبر باشد." };
  }

  revalidatePath("/students");
  revalidatePath("/");
  return { success: id ? "پرونده هنرجو به‌روزرسانی شد." : "هنرجوی جدید ثبت شد." };
}


export async function linkStudentLogin(studentId: string): Promise<ActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) return { error: "شناسه هنرجو معتبر نیست." };
  const supabase = await createClient();
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", {
    required_permission: "students.update"
  });
  if (permissionError || allowed !== true) return { error: "برای اتصال حساب هنرجو دسترسی لازم را ندارید." };

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id,email")
    .eq("id", studentId)
    .maybeSingle();
  if (studentError || !student) return { error: "پرونده هنرجو پیدا نشد." };
  if (!student.email) return { error: "ابتدا ایمیل هنرجو را در پرونده ثبت کنید." };

  const { error } = await supabase.rpc("link_student_account" as never, {
    p_student_id: studentId,
    p_email: student.email
  } as never);
  if (error) return { error: error.message.includes("account_not_found") ? "حساب کاربری فعالی با این ایمیل پیدا نشد؛ ابتدا حساب ورود هنرجو را ایجاد کنید." : error.message.includes("account_has_other_role") ? "این حساب نقش مدیریتی یا کارمندی دارد و برای اتصال به هنرجو مناسب نیست." : "اتصال حساب انجام نشد. ممکن است این حساب به هنرجوی دیگری متصل باشد." };

  revalidatePath("/students");
  revalidatePath("/my-training");
  return { success: "حساب ورود هنرجو متصل شد؛ اکنون می‌تواند برنامه‌های منتشرشده را ببیند." };
}
