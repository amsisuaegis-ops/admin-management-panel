"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

type Result = { success?: string; error?: string };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function value(form: FormData, key: string) {
  const raw = form.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

function validDateTime(input: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input)
    && Number.isFinite(Date.parse(input));
}

async function authorized(permission: string) {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) return { error: "نشست معتبر نیست؛ دوباره وارد شوید." } as const;
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: permission });
  if (permissionError || allowed !== true) return { error: "برای این عملیات مجوز کافی ندارید." } as const;
  return { db: supabase as unknown as SupabaseClient, user: auth.user } as const;
}

export async function saveClass(formData: FormData): Promise<Result> {
  const id = value(formData, "id");
  const code = value(formData, "code").toUpperCase();
  const name = value(formData, "name");
  const styleId = value(formData, "style_id");
  const termId = value(formData, "term_id");
  const coachName = value(formData, "coach_name");
  const location = value(formData, "location");
  const description = value(formData, "description");
  const capacity = Number(value(formData, "capacity"));
  const status = value(formData, "status") || "draft";

  if (id && !uuidPattern.test(id)) return { error: "شناسه کلاس معتبر نیست." };
  if (!/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(code)) return { error: "کد کلاس باید ۲ تا ۳۲ نویسه معتبر داشته باشد." };
  if (name.length < 2 || name.length > 120) return { error: "نام کلاس باید بین ۲ تا ۱۲۰ نویسه باشد." };
  if (styleId && !uuidPattern.test(styleId)) return { error: "سبک انتخاب‌شده معتبر نیست." };
  if (termId && !uuidPattern.test(termId)) return { error: "ترم انتخاب‌شده معتبر نیست." };
  if (coachName.length > 120 || location.length > 160 || description.length > 1500) return { error: "طول یکی از فیلدها بیش از حد مجاز است." };
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) return { error: "ظرفیت باید بین ۱ تا ۵۰۰ نفر باشد." };
  if (!["draft", "active", "paused", "completed"].includes(status)) return { error: "وضعیت کلاس معتبر نیست." };

  const auth = await authorized(id ? "classes.update" : "classes.create");
  if ("error" in auth) return auth;
  const payload = { code, name, style_id: styleId || null, term_id: termId || null, coach_name: coachName || null, location: location || null, description: description || null, capacity, status };

  const query = id
    ? await auth.db.from("classes").update(payload).eq("id", id).neq("status", "archived").select("id").maybeSingle()
    : await auth.db.from("classes").insert({ ...payload, created_by: auth.user.id }).select("id").maybeSingle();

  if (query.error) return { error: query.error.code === "23505" ? "این کد کلاس قبلاً ثبت شده است." : "ذخیره کلاس انجام نشد؛ ارتباط و اطلاعات را بررسی کنید." };
  if (id && !query.data) return { error: "کلاس پیدا نشد یا بایگانی شده است." };
  revalidatePath("/classes");
  revalidatePath("/");
  return { success: id ? "تغییرات کلاس ذخیره شد." : "کلاس جدید ثبت شد." };
}

export async function archiveClass(classId: string): Promise<Result> {
  if (!uuidPattern.test(classId)) return { error: "شناسه کلاس معتبر نیست." };
  const auth = await authorized("classes.update");
  if ("error" in auth) return auth;
  const { data, error } = await auth.db.from("classes").update({ status: "archived" }).eq("id", classId).neq("status", "archived").select("id").maybeSingle();
  if (error) return { error: "بایگانی کلاس انجام نشد." };
  if (!data) return { error: "کلاس پیدا نشد یا قبلاً بایگانی شده است." };
  revalidatePath("/classes");
  revalidatePath("/");
  return { success: "کلاس بایگانی شد؛ سوابق جلسات حفظ شده‌اند." };
}

export async function createClassSession(formData: FormData): Promise<Result> {
  const classId = value(formData, "class_id");
  const title = value(formData, "title") || "جلسه آموزشی";
  const startsAt = value(formData, "starts_at");
  const endsAt = value(formData, "ends_at");
  const notes = value(formData, "notes");
  if (!uuidPattern.test(classId)) return { error: "کلاس انتخاب‌شده معتبر نیست." };
  if (title.length < 2 || title.length > 120 || notes.length > 1000) return { error: "عنوان یا توضیحات جلسه معتبر نیست." };
  if (!validDateTime(startsAt) || !validDateTime(endsAt) || Date.parse(endsAt) <= Date.parse(startsAt)) return { error: "زمان جلسه معتبر نیست؛ پایان باید بعد از شروع باشد." };
  const auth = await authorized("class_sessions.create");
  if ("error" in auth) return auth;
  const { data: classRow, error: classError } = await auth.db.from("classes")
    .select("id,status").eq("id", classId).maybeSingle();
  if (classError || !classRow) return { error: "کلاس انتخاب‌شده پیدا نشد." };
  if (classRow.status !== "active") return { error: "ثبت جلسه فقط برای کلاس فعال امکان‌پذیر است." };
  const { error } = await auth.db.from("class_sessions").insert({
    class_id: classId, title, starts_at: startsAt,
    ends_at: endsAt, notes: notes || null, created_by: auth.user.id
  });
  if (error) {
    if (error.code === "23P01" || error.code === "23505" || error.message?.includes("تداخل")) {
      return { error: "این بازه زمانی با جلسه دیگری از همین کلاس تداخل دارد." };
    }
    if (error.message?.includes("فقط برای کلاس فعال")) return { error: "ثبت جلسه فقط برای کلاس فعال امکان‌پذیر است." };
    return { error: "ثبت جلسه انجام نشد؛ کلاس و زمان را بررسی کنید." };
  }
  revalidatePath("/classes");
  revalidatePath("/");
  return { success: "جلسه زمان‌بندی شد." };
}

export async function setClassSessionStatus(sessionId: string, status: "scheduled" | "completed" | "cancelled"): Promise<Result> {
  if (!uuidPattern.test(sessionId) || !["scheduled", "completed", "cancelled"].includes(status)) return { error: "درخواست تغییر وضعیت معتبر نیست." };
  const auth = await authorized("class_sessions.update");
  if ("error" in auth) return auth;
  const { data: current, error: readError } = await auth.db.from("class_sessions")
    .select("id,status").eq("id", sessionId).maybeSingle();
  if (readError || !current) return { error: "جلسه پیدا نشد یا دسترسی لازم را ندارید." };
  if (current.status !== "scheduled" || status === "scheduled") {
    return { error: "فقط جلسه برنامه‌ریزی‌شده را می‌توان یک‌بار برگزارشده یا لغوشده ثبت کرد." };
  }
  const { data, error } = await auth.db.from("class_sessions").update({ status })
    .eq("id", sessionId).eq("status", "scheduled").select("id").maybeSingle();
  if (error) return { error: "تغییر وضعیت جلسه انجام نشد." };
  if (!data) return { error: "وضعیت جلسه هم‌زمان تغییر کرده است؛ صفحه را تازه‌سازی کنید." };
  revalidatePath("/classes");
  return { success: "وضعیت جلسه به‌روزرسانی شد." };
}

export async function enrollStudent(classId: string, studentId: string): Promise<Result> {
  if (!uuidPattern.test(classId) || !uuidPattern.test(studentId)) return { error: "کلاس یا هنرجوی انتخاب‌شده معتبر نیست." };
  const auth = await authorized("classes.update");
  if ("error" in auth) return auth;
  const { error } = await auth.db.rpc("enroll_student_in_class", {
    p_class_id: classId,
    p_student_id: studentId
  });
  if (error) {
    const message = error.message || "";
    if (message.includes("ظرفیت")) return { error: "ظرفیت کلاس تکمیل شده است." };
    if (message.includes("عضو این کلاس")) return { error: "این هنرجو قبلاً در کلاس ثبت شده است." };
    if (message.includes("کلاس فعال")) return { error: "ثبت‌نام فقط در کلاس فعال امکان‌پذیر است." };
    if (message.includes("هنرجوی فعال")) return { error: "هنرجوی انتخاب‌شده فعال نیست." };
    return { error: "ثبت‌نام هنرجو انجام نشد؛ وضعیت کلاس و هنرجو را بررسی کنید." };
  }
  revalidatePath("/classes");
  revalidatePath("/students");
  return { success: "هنرجو با موفقیت به کلاس اضافه شد." };
}

export async function setClassStudentStatus(classId: string, studentId: string, status: "active" | "paused" | "completed"): Promise<Result> {
  if (!uuidPattern.test(classId) || !uuidPattern.test(studentId) || !["active", "paused", "completed"].includes(status)) {
    return { error: "درخواست تغییر وضعیت عضویت معتبر نیست." };
  }
  const auth = await authorized("classes.update");
  if ("error" in auth) return auth;
  if (status === "active") {
    const { error } = await auth.db.rpc("enroll_student_in_class", { p_class_id: classId, p_student_id: studentId });
    if (error) return { error: error.message?.includes("ظرفیت") ? "ظرفیت کلاس تکمیل شده است." : "فعال‌سازی مجدد عضویت انجام نشد." };
  } else {
    const { data, error } = await auth.db.from("class_students")
      .update({ status })
      .eq("class_id", classId)
      .eq("student_id", studentId)
      .select("student_id")
      .maybeSingle();
    if (error) return { error: "تغییر وضعیت عضویت انجام نشد." };
    if (!data) return { error: "عضویت موردنظر پیدا نشد." };
  }
  revalidatePath("/classes");
  revalidatePath("/students");
  return { success: status === "paused" ? "عضویت هنرجو متوقف شد؛ سوابق حفظ شده‌اند." : status === "completed" ? "عضویت به پایان‌یافته تغییر کرد." : "عضویت هنرجو فعال شد." };
}
