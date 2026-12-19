"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type CompletionResult = {
  success: boolean;
  completed?: boolean;
  error?: string;
};

export async function setTrainingExerciseCompletion(input: {
  exerciseId: string;
  completedOn: string;
  completed: boolean;
  timezone: string;
}): Promise<CompletionResult> {
  const { exerciseId, completedOn, completed, timezone } = input;

  if (!/^[0-9a-f-]{36}$/i.test(exerciseId)) {
    return { success: false, error: "شناسه تمرین معتبر نیست." };
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(completedOn) ||
    Number.isNaN(new Date(`${completedOn}T00:00:00.000Z`).getTime()) ||
    new Date(`${completedOn}T00:00:00.000Z`).toISOString().slice(0, 10) !== completedOn
  ) {
    return { success: false, error: "تاریخ ثبت فعالیت معتبر نیست." };
  }

  if (typeof completed !== "boolean" || !timezone || timezone.length > 100) {
    return { success: false, error: "اطلاعات ثبت فعالیت کامل نیست." };
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    return { success: false, error: "برای ثبت تمرین ابتدا وارد حساب هنرجویی شوید." };
  }

  const { error } = await supabase.rpc("set_training_exercise_completion", {
    p_exercise_id: exerciseId,
    p_completed_on: completedOn,
    p_completed: completed,
    p_timezone: timezone,
  });

  if (error) {
    const message = error.message;
    if (message.includes("completion_must_be_today")) {
      return { success: false, error: "ثبت فقط برای تاریخ امروز امکان‌پذیر است." };
    }
    if (message.includes("exercise_schedule_inactive_today")) {
      return { success: false, error: "بازه زمانی تعیین‌شده برای این حرکت به پایان رسیده یا هنوز شروع نشده است." };
    }
    if (message.includes("program_not_active_today")) {
      return { success: false, error: "این برنامه در تاریخ امروز فعال نیست." };
    }
    if (message.includes("exercise_not_available")) {
      return { success: false, error: "این تمرین به برنامه فعال حساب شما تعلق ندارد." };
    }
    if (message.includes("invalid_timezone")) {
      return { success: false, error: "منطقه زمانی دستگاه معتبر نیست." };
    }
    return { success: false, error: "ذخیره وضعیت تمرین انجام نشد. دوباره تلاش کنید." };
  }

  revalidatePath("/my-training");
  revalidatePath("/student-preview");

  return { success: true, completed };
}
