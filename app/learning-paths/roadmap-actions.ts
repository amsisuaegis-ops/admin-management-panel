"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getReusableRoadmapStructureError } from "@/lib/learning-roadmap-validation";
import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { success?: string; error?: string };
type RoadmapNodeInput = {
  id: string;
  parent_id: string | null;
  title: string;
  description: string;
  node_type: "course" | "chapter" | "lesson";
  estimated_minutes: number | null;
  position: number;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function saveLearningRoadmap(formData: FormData): Promise<Result> {
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const description = String(formData.get("description") ?? "").trim();
  const rawId = String(formData.get("roadmap_id") ?? "").trim();
  const expectedRevisionId = String(formData.get("expected_revision_id") ?? "").trim();
  let rawNodes: unknown;
  try {
    rawNodes = JSON.parse(String(formData.get("nodes_json") ?? "[]"));
  } catch {
    return { error: "ساختار مجموعه آموزشی معتبر نیست." };
  }

  if (rawId && !uuid.test(rawId)) return { error: "شناسه مجموعه آموزشی معتبر نیست." };
  if (rawId && !uuid.test(expectedRevisionId)) {
    return { error: "نسخه تأییدشده مجموعه در دسترس نیست؛ صفحه را تازه‌سازی و دوباره باز کن." };
  }
  if (!rawId && expectedRevisionId) return { error: "نسخه پایه برای مجموعه جدید معتبر نیست." };
  if (name.length < 2 || name.length > 120 || description.length > 1500) {
    return { error: "عنوان مجموعه باید ۲ تا ۱۲۰ نویسه و توضیحات حداکثر ۱۵۰۰ نویسه باشد." };
  }
  if (!Array.isArray(rawNodes) || rawNodes.length > 2000) {
    return { error: "هر مجموعه می‌تواند حداکثر ۲۰۰۰ گره آموزشی داشته باشد." };
  }

  const nodes: RoadmapNodeInput[] = [];
  const seen = new Map<string, RoadmapNodeInput>();
  for (const [position, raw] of rawNodes.entries()) {
    if (!raw || typeof raw !== "object") return { error: "یکی از موارد ساختار معتبر نیست." };
    const item = raw as Record<string, unknown>;
    const id = String(item.id ?? "");
    const parentId = item.parent_id ? String(item.parent_id) : null;
    const type = String(item.node_type ?? "");
    const title = String(item.title ?? "").trim();
    const itemDescription = String(item.description ?? "").trim();
    const estimated = item.estimated_minutes === "" || item.estimated_minutes == null
      ? null
      : Number(item.estimated_minutes);

    if (!uuid.test(id) || seen.has(id)) return { error: "شناسه یکی از موارد معتبر یا یکتا نیست." };
    if (!["course", "chapter", "lesson"].includes(type)) return { error: "نوع یکی از موارد معتبر نیست." };
    if (!title || title.length > 180 || itemDescription.length > 1500) return { error: "عنوان یا توضیحات یکی از موارد معتبر نیست." };
    if (estimated !== null && (!Number.isInteger(estimated) || estimated < 1 || estimated > 100000)) {
      return { error: "زمان تخمینی قسمت باید عددی بین ۱ تا ۱۰۰٬۰۰۰ دقیقه باشد." };
    }

    const node: RoadmapNodeInput = {
      id,
      parent_id: parentId,
      title,
      description: itemDescription,
      node_type: type as RoadmapNodeInput["node_type"],
      estimated_minutes: estimated,
      position
    };
    if (type === "course" && parentId) return { error: "درس باید در ریشه مجموعه قرار بگیرد." };
    if (type === "chapter" && (!parentId || seen.get(parentId)?.node_type !== "course")) {
      return { error: "هر فصل باید مستقیماً زیرمجموعه یک درس باشد." };
    }
    if (type === "lesson" && (!parentId || seen.get(parentId)?.node_type !== "chapter")) {
      return { error: "هر قسمت باید مستقیماً زیرمجموعه یک فصل باشد." };
    }
    seen.set(id, node);
    nodes.push(node);
  }

  const structureError = getReusableRoadmapStructureError(nodes);
  if (structureError) return { error: structureError };

  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای مدیریت مجموعه‌های آموزشی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("submit_learning_roadmap_revision", {
    p_roadmap_id: rawId || null,
    p_expected_revision_id: expectedRevisionId || null,
    p_name: name,
    p_description: description || null,
    p_nodes: nodes
  });
  if (error || !data) {
    const message = error?.message ?? "";
    if (message.includes("not_authorized")) return { error: "دسترسی مدیریت مجموعه‌های آموزشی را ندارید." };
    if (message.includes("learning_roadmap_pending_revision_exists") || message.includes("learning_roadmap_one_pending_revision_uidx")) return { error: "برای این مجموعه یک نسخه در انتظار تأیید وجود دارد؛ ابتدا همان نسخه را تأیید یا رد کنید." };
    if (message.includes("learning_roadmap_requires_course_chapter")) return { error: "هر مجموعه باید حداقل یک درس داشته باشد و هر درس دست‌کم یک فصل داشته باشد." };
    if (message.includes("learning_roadmaps_name_lower_uidx") || message.includes("duplicate key")) {
      return { error: "مجموعه دیگری با همین عنوان وجود دارد." };
    }
    if (message.includes("learning_roadmap_not_found")) return { error: "مجموعه آموزشی پیدا نشد یا بایگانی شده است." };
    if (message.includes("learning_roadmap_stale_revision")) return { error: "این مجموعه پس از بازشدن ویرایشگر در پنل دیگری تغییر کرده است. برای جلوگیری از بازنویسی نسخه جدید، صفحه را تازه‌سازی و تغییرات را دوباره اعمال کن." };
    if (message.includes("invalid_learning_roadmap_hierarchy")) {
      return { error: "ساختار درس، فصل و قسمت معتبر نیست." };
    }
    return { error: "ذخیره مجموعه آموزشی انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
  }

  revalidatePath("/learning-paths");
  return { success: rawId ? "نسخه جدید ثبت شد و تا تأیید مدیر، محتوای منتشرشده بدون تغییر می‌ماند." : "مجموعه آموزشی ایجاد شد و نسخه اولیه برای تأیید مدیر ارسال شد." };
}


export async function approveLearningRoadmapRevision(revisionId: string): Promise<Result> {
  if (!uuid.test(revisionId)) return { error: "شناسه نسخه آموزشی معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای تأیید نسخه آموزشی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("approve_learning_roadmap_revision", { p_revision_id: revisionId });
  if (error || !data) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی تأیید نسخه آموزشی را ندارید." };
    if (error?.message.includes("learning_node_progress_conflict")) return { error: "این تغییر با پیشرفت ثبت‌شده ناسازگار است؛ هیچ بخشی از همگام‌سازی اعمال نشد." };
    return { error: "تأیید و همگام‌سازی نسخه انجام نشد؛ تغییرات قبلی هنرجویان حفظ شده است." };
  }
  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: "نسخه تأیید شد و برنامه‌های متصل در یک تراکنش به‌روزرسانی شدند؛ پیشرفت فعالیت‌های موجود حفظ شد." };
}

export async function rejectLearningRoadmapRevision(revisionId: string, note = ""): Promise<Result> {
  if (!uuid.test(revisionId) || note.length > 1000) return { error: "اطلاعات رد نسخه معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data, error } = await db.rpc("reject_learning_roadmap_revision", { p_revision_id: revisionId, p_note: note });
  if (error || data !== true) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی رد نسخه آموزشی را ندارید." };
    return { error: "رد نسخه آموزشی انجام نشد." };
  }
  revalidatePath("/learning-paths");
  return { success: "نسخه پیشنهادی رد شد؛ محتوای منتشرشده تغییری نکرد." };
}

export async function archiveLearningRoadmap(roadmapId: string): Promise<Result> {
  if (!uuid.test(roadmapId)) return { error: "شناسه مجموعه آموزشی معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای مدیریت مجموعه‌های آموزشی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("archive_learning_roadmap", { p_roadmap_id: roadmapId });
  if (error || data !== true) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی بایگانی مجموعه آموزشی را ندارید." };
    return { error: "بایگانی مجموعه آموزشی انجام نشد." };
  }
  revalidatePath("/learning-paths");
  return { success: "مجموعه آموزشی بایگانی شد؛ اطلاعات آن حذف نشده است." };
}

export async function restoreLearningRoadmap(roadmapId: string): Promise<Result> {
  if (!uuid.test(roadmapId)) return { error: "شناسه مجموعه آموزشی معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای مدیریت مجموعه‌های آموزشی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("restore_learning_roadmap", { p_roadmap_id: roadmapId });
  if (error || data !== true) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی بازگردانی مجموعه آموزشی را ندارید." };
    return { error: "بازگردانی مجموعه آموزشی انجام نشد." };
  }
  revalidatePath("/learning-paths");
  return { success: "مجموعه آموزشی به فهرست فعال بازگردانده شد." };
}
