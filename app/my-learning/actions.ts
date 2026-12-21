"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { success: boolean; completed?: boolean; completedCount?: number; error?: string };

export async function setLearningPathProgress(input: {
  nodeId: string;
  completed: boolean;
  completedCount: number;
  note?: string;
  timezone?: string;
}): Promise<Result> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.nodeId)) {
    return { success: false, error: "شناسه فعالیت معتبر نیست." };
  }
  if (typeof input.completed !== "boolean" || !Number.isInteger(input.completedCount) || input.completedCount < 0 || input.completedCount > 10000 || (input.note?.length ?? 0) > 500 || (input.timezone?.length ?? 0) > 100) {
    return { success: false, error: "مقدار پیشرفت معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { success: false, error: "برای ثبت پیشرفت ابتدا وارد حساب هنرجویی شوید." };

  const db = supabase as unknown as SupabaseClient;
  const { data, error } = await db.rpc("set_learning_path_progress", {
    p_node_id: input.nodeId,
    p_is_completed: input.completed,
    p_completed_count: input.completedCount,
    p_student_note: input.note?.trim() || null,
    p_timezone: input.timezone || "UTC"
  });
  if (error) {
    if (error.message.includes("learning_activity_not_available")) return { success: false, error: "این فعالیت در مسیر فعال حساب شما وجود ندارد." };
    if (error.message.includes("learning_path_not_active_today")) return { success: false, error: "این مسیر خارج از بازه زمانی تعیین‌شده است." };
    if (error.message.includes("progress_exceeds_target")) return { success: false, error: "مقدار واردشده از هدف فعالیت بیشتر است." };
    if (error.message.includes("invalid_timezone")) return { success: false, error: "منطقه زمانی دستگاه معتبر نیست." };
    return { success: false, error: "ذخیره پیشرفت انجام نشد. دوباره تلاش کنید." };
  }

  revalidatePath("/my-learning");
  revalidatePath("/learning-paths");
  return { success: true, completed: Boolean(data), completedCount: input.completedCount };
}
