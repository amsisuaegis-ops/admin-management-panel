"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { success?: string; error?: string };
type ExerciseInput = {
  name: string;
  instructions: string;
  sets_count: number;
  reps_count: number | null;
  duration_seconds: number | null;
  rest_seconds: number;
  active_days: number;
};

export async function createTrainingProgram(formData: FormData): Promise<Result> {
  const studentId = String(formData.get("student_id") ?? "").trim();
  const styleId = String(formData.get("style_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const startsOn = String(formData.get("starts_on") ?? "").trim();
  let endsOn = String(formData.get("ends_on") ?? "").trim();
  const durationRaw = String(formData.get("duration_days") ?? "").trim();
  const durationDays = durationRaw ? Number(durationRaw) : null;
  const count = Number(formData.get("exercise_count") ?? 0);

  if (!/^[0-9a-f-]{36}$/i.test(studentId) || !/^[0-9a-f-]{36}$/i.test(styleId)) return { error: "هنرجو یا سبک ورزشی انتخاب‌شده معتبر نیست." };
  if (title.length < 2 || title.length > 160 || description.length > 1500) return { error: "عنوان یا توضیحات برنامه معتبر نیست." };
  if (!["draft", "published"].includes(status)) return { error: "وضعیت برنامه معتبر نیست." };
  const validDate = (value: string) => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!validDate(startsOn) || !validDate(endsOn) || (startsOn && endsOn && endsOn < startsOn)) return { error: "بازه زمانی برنامه معتبر نیست." };
  if (durationDays !== null && (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365)) return { error: "مدت برنامه باید بین ۱ تا ۳۶۵ روز باشد." };
  let effectiveStartsOn = startsOn;
  if (!Number.isInteger(count) || count < 1 || count > 40) return { error: "برنامه باید حداقل یک و حداکثر ۴۰ حرکت داشته باشد." };

  const exercises: ExerciseInput[] = [];
  for (let i = 0; i < count; i += 1) {
    const name = String(formData.get(`exercise_${i}_name`) ?? "").trim();
    const instructions = String(formData.get(`exercise_${i}_instructions`) ?? "").trim();
    const sets = Number(formData.get(`exercise_${i}_sets`));
    const repsRaw = String(formData.get(`exercise_${i}_reps`) ?? "").trim();
    const durationRaw = String(formData.get(`exercise_${i}_duration`) ?? "").trim();
    const rest = Number(formData.get(`exercise_${i}_rest`) ?? 0);
    const activeDaysRaw = String(formData.get(`exercise_${i}_active_days`) ?? "").trim();
    const activeDays = activeDaysRaw ? Number(activeDaysRaw) : 30;
    const reps = repsRaw ? Number(repsRaw) : null;
    const duration = durationRaw ? Number(durationRaw) : null;
    if (name.length < 2 || name.length > 160 || instructions.length > 1500) return { error: `نام یا توضیحات حرکت شماره ${i + 1} معتبر نیست.` };
    if (!Number.isInteger(sets) || sets < 1 || sets > 30) return { error: `تعداد ست حرکت شماره ${i + 1} باید بین ۱ تا ۳۰ باشد.` };
    if (reps !== null && (!Number.isInteger(reps) || reps < 1 || reps > 500)) return { error: `تعداد تکرار حرکت شماره ${i + 1} معتبر نیست.` };
    if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 86400)) return { error: `زمان حرکت شماره ${i + 1} معتبر نیست.` };
    if (reps === null && duration === null) return { error: `برای حرکت شماره ${i + 1} تعداد تکرار یا زمان را وارد کنید.` };
    if (!Number.isInteger(rest) || rest < 0 || rest > 3600) return { error: `زمان استراحت حرکت شماره ${i + 1} معتبر نیست.` };
    if (!Number.isInteger(activeDays) || activeDays < 1 || activeDays > 365) return { error: `مدت حرکت شماره ${i + 1} باید بین ۱ تا ۳۶۵ روز باشد.` };
    exercises.push({ name, instructions, sets_count: sets, reps_count: reps, duration_seconds: duration, rest_seconds: rest, active_days: activeDays });
  }
  if (!effectiveStartsOn) effectiveStartsOn = new Date().toISOString().slice(0, 10);
  if (durationDays !== null) {
    const endDate = new Date(`${effectiveStartsOn}T00:00:00.000Z`);
    endDate.setUTCDate(endDate.getUTCDate() + durationDays - 1);
    endsOn = endDate.toISOString().slice(0, 10);
  } else if (!endsOn) {
    const maxActiveDays = Math.max(...exercises.map((exercise) => exercise.active_days));
    const endDate = new Date(`${effectiveStartsOn}T00:00:00.000Z`);
    endDate.setUTCDate(endDate.getUTCDate() + maxActiveDays - 1);
    endsOn = endDate.toISOString().slice(0, 10);
  }
  if (endsOn && endsOn < effectiveStartsOn) return { error: "تاریخ پایان برنامه نمی‌تواند قبل از شروع باشد." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "ابتدا وارد حساب کاربری شوید." };
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: "exercises.create" });
  if (permissionError || allowed !== true) return { error: "دسترسی ساخت برنامه تمرینی را ندارید." };

  const db = supabase as unknown as SupabaseClient;
  const { error } = await db.rpc("create_training_program", {
    p_student_id: studentId,
    p_style_id: styleId,
    p_title: title,
    p_description: description || null,
    p_status: status,
    p_starts_on: effectiveStartsOn || null,
    p_ends_on: endsOn || null,
    p_exercises: exercises
  });
  if (error) return { error: error.message.includes("not_authorized") ? "دسترسی لازم را ندارید." : "ثبت برنامه انجام نشد؛ اطلاعات هنرجو، سبک و حرکت‌ها را بررسی کنید." };
  revalidatePath("/exercises");
  revalidatePath("/my-training");
  revalidatePath("/students");
  return { success: status === "published" ? "برنامه ذخیره و برای هنرجو منتشر شد." : "برنامه به‌صورت پیش‌نویس ذخیره شد." };
}
