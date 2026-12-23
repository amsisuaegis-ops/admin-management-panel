"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
  let rawNodes: unknown;
  try {
    rawNodes = JSON.parse(String(formData.get("nodes_json") ?? "[]"));
  } catch {
    return { error: "ساختار مسیر معتبر نیست." };
  }

  if (rawId && !uuid.test(rawId)) return { error: "شناسه مسیر معتبر نیست." };
  if (name.length < 2 || name.length > 120 || description.length > 1500) {
    return { error: "نام مسیر باید ۲ تا ۱۲۰ نویسه و توضیحات حداکثر ۱۵۰۰ نویسه باشد." };
  }
  if (!Array.isArray(rawNodes) || rawNodes.length < 2 || rawNodes.length > 200) {
    return { error: "هر مسیر اصلی حداکثر ۲۰۰ گره آموزشی می‌تواند داشته باشد تا برای هنرجو قابل استفاده باشد." };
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
      return { error: "زمان تخمینی درس باید عددی بین ۱ تا ۱۰۰٬۰۰۰ دقیقه باشد." };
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
    if (type === "course" && parentId) return { error: "دوره باید در ریشه مسیر قرار بگیرد." };
    if (type === "chapter" && (!parentId || seen.get(parentId)?.node_type !== "course")) {
      return { error: "هر فصل باید مستقیماً زیرمجموعه یک دوره باشد." };
    }
    if (type === "lesson" && (!parentId || seen.get(parentId)?.node_type !== "chapter")) {
      return { error: "هر درس باید مستقیماً زیرمجموعه یک فصل باشد." };
    }
    seen.set(id, node);
    nodes.push(node);
  }

  const courses = nodes.filter(node => node.node_type === "course");
  if (!courses.length || courses.some(course => !nodes.some(node => node.parent_id === course.id && node.node_type === "chapter"))) {
    return { error: "هر مسیر باید حداقل یک دوره داشته باشد و هر دوره دست‌کم یک فصل." };
  }

  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای مدیریت مسیرهای اصلی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("save_learning_roadmap", {
    p_roadmap_id: rawId || null,
    p_name: name,
    p_description: description || null,
    p_nodes: nodes
  });
  if (error || !data) {
    const message = error?.message ?? "";
    if (message.includes("not_authorized")) return { error: "دسترسی مدیریت مسیرهای اصلی را ندارید." };
    if (message.includes("learning_roadmaps_name_lower_uidx") || message.includes("duplicate key")) {
      return { error: "مسیر دیگری با همین نام وجود دارد." };
    }
    if (message.includes("learning_roadmap_not_found")) return { error: "مسیر پیدا نشد یا بایگانی شده است." };
    if (message.includes("learning_roadmap_requires_course_chapter") || message.includes("invalid_learning_roadmap_hierarchy")) {
      return { error: "ساختار دوره، فصل و درس معتبر نیست." };
    }
    return { error: "ذخیره مسیر اصلی انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
  }

  revalidatePath("/learning-paths");
  return { success: rawId ? "مسیر اصلی و ساختار آن به‌روزرسانی شد." : "مسیر اصلی جدید ساخته شد." };
}

export async function archiveLearningRoadmap(roadmapId: string): Promise<Result> {
  if (!uuid.test(roadmapId)) return { error: "شناسه مسیر معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "برای مدیریت مسیرهای اصلی باید وارد پنل شوید." };

  const { data, error } = await db.rpc("archive_learning_roadmap", { p_roadmap_id: roadmapId });
  if (error || data !== true) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی بایگانی مسیر را ندارید." };
    return { error: "بایگانی مسیر انجام نشد." };
  }
  revalidatePath("/learning-paths");
  return { success: "مسیر اصلی بایگانی شد؛ اطلاعات آن حذف نشده است." };
}
