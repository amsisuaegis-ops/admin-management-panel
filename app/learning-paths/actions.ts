"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLearningPathHierarchyError } from "@/lib/learning-path-hierarchy";

type Result = { success?: string; error?: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validDate = (value: string) => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime())
  && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value);

export async function createLearningPath(formData: FormData): Promise<Result> {
  const studentId = String(formData.get("student_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "academic");
  const status = String(formData.get("status") ?? "draft");
  const startsOn = String(formData.get("starts_on") ?? "").trim();
  const endsOn = String(formData.get("ends_on") ?? "").trim();
  let nodes: unknown;

  try { nodes = JSON.parse(String(formData.get("nodes_json") ?? "[]")); } catch { return { error: "ساختار سرفصل‌ها معتبر نیست." }; }

  if (!uuid.test(studentId)) return { error: "هنرجوی انتخاب‌شده معتبر نیست." };
  if (title.length < 2 || title.length > 160 || description.length > 2000) return { error: "عنوان یا توضیحات هدف معتبر نیست." };
  if (!["academic", "skill", "personal", "professional", "language", "other"].includes(category)) return { error: "دسته‌بندی هدف معتبر نیست." };
  if (!["draft", "published"].includes(status)) return { error: "وضعیت انتشار معتبر نیست." };
  if (!validDate(startsOn) || !validDate(endsOn) || (startsOn && endsOn && endsOn < startsOn)) return { error: "بازه زمانی هدف معتبر نیست." };
  if (!Array.isArray(nodes) || nodes.length < 1 || nodes.length > 200) return { error: "مسیر باید حداقل یک و حداکثر ۲۰۰ سرفصل یا فعالیت داشته باشد." };

  const normalized = nodes.map((raw, index) => {
    const node = raw as Record<string, unknown>;
    const type = String(node.node_type ?? "");
    const group = type === "chapter" || type === "section" || type === "lesson";
    const mode = group ? null : String(node.completion_mode ?? "checkbox");
    const target = mode === "count" ? Number(node.target_count) : null;
    return {
      id: String(node.id ?? ""),
      parent_id: node.parent_id ? String(node.parent_id) : null,
      title: String(node.title ?? "").trim(),
      description: String(node.description ?? "").trim(),
      node_type: type,
      completion_mode: mode,
      target_count: target,
      unit_label: mode === "count" ? String(node.unit_label ?? "").trim() : null,
      estimated_minutes: node.estimated_minutes ? Number(node.estimated_minutes) : null,
      source_roadmap_id: node.source_roadmap_id ? String(node.source_roadmap_id) : null,
      source_roadmap_node_id: node.source_roadmap_node_id ? String(node.source_roadmap_node_id) : null,
      position: index
    };
  });

  const hierarchyError = getLearningPathHierarchyError(normalized);
  if (hierarchyError) return { error: hierarchyError };

  const ids = new Set<string>();
  for (const node of normalized) {
    if (!uuid.test(node.id) || ids.has(node.id)) return { error: "شناسه یکی از سرفصل‌ها معتبر یا یکتا نیست." };
    ids.add(node.id);
    if (!node.title || node.title.length > 180 || node.description.length > 1500) return { error: "عنوان یا توضیحات یکی از موارد معتبر نیست." };
    if (!["chapter", "section", "video", "lesson", "episode", "task", "practice", "reading", "project", "milestone"].includes(node.node_type)) return { error: "نوع یکی از سرفصل‌ها معتبر نیست." };
    if (!["chapter", "section", "lesson"].includes(node.node_type)) {
      if (node.completion_mode === "count") {
        if (!Number.isInteger(node.target_count) || (node.target_count ?? 0) < 1 || (node.target_count ?? 0) > 10000) return { error: "تعداد هدف باید بین ۱ تا ۱۰٬۰۰۰ باشد." };
        if (!node.unit_label || node.unit_label.length > 40) return { error: "واحد شمارش را مشخص کنید؛ مثلاً ویدئو یا تمرین." };
      } else if (node.completion_mode !== "checkbox") return { error: "روش تکمیل فعالیت معتبر نیست." };
    }
    if (node.estimated_minutes !== null && (!Number.isInteger(node.estimated_minutes) || node.estimated_minutes < 1 || node.estimated_minutes > 100000)) return { error: "زمان تخمینی یکی از فعالیت‌ها معتبر نیست." };
  }

  const sourceRoadmapIds = new Set(normalized.map(node => node.source_roadmap_id).filter((id): id is string => Boolean(id)));
  const sourceNodeIds = normalized.map(node => node.source_roadmap_node_id).filter((id): id is string => Boolean(id));
  if (sourceRoadmapIds.size > 1 || sourceNodeIds.some(id => !uuid.test(id)) || [...sourceRoadmapIds].some(id => !uuid.test(id))) return { error: "پیوند ساختار برنامه به مجموعه آموزشی معتبر نیست." };
  const sourceRoadmapId = [...sourceRoadmapIds][0] ?? null;

  const pathId = String(formData.get("path_id") ?? "").trim();
  const expectedUpdatedAt = String(formData.get("expected_updated_at") ?? "").trim();
  if (pathId && !uuid.test(pathId)) return { error: "شناسه مسیر برای ویرایش معتبر نیست." };
  if (pathId && (!expectedUpdatedAt || Number.isNaN(Date.parse(expectedUpdatedAt)))) {
    return { error: "نسخه فعلی برنامه در دسترس نیست؛ صفحه را تازه‌سازی و دوباره باز کن." };
  }

  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const rpcName = pathId ? "update_learning_path" : "create_learning_path";
  const rpcArgs = pathId ? {
    p_path_id: pathId, p_title: title, p_description: description || null,
    p_category: category, p_starts_on: startsOn || null, p_ends_on: endsOn || null,
    p_nodes: normalized, p_expected_updated_at: expectedUpdatedAt
  } : {
    p_student_id: studentId, p_title: title, p_description: description || null,
    p_category: category, p_status: status, p_starts_on: startsOn || null,
    p_ends_on: endsOn || null, p_nodes: normalized
  };
  const { error } = pathId ? await db.rpc(rpcName, rpcArgs) : sourceRoadmapId ? await db.rpc("create_learning_path_from_roadmap", { ...rpcArgs, p_source_roadmap_id: sourceRoadmapId }) : await db.rpc(rpcName, rpcArgs);
  if (error) {
    const message = error.message;
    if (message.includes("student_not_ready")) return { error: "برای انتشار هدف، هنرجو باید حساب فعال داشته باشد." };
    if (message.includes("not_authorized")) return { error: "دسترسی تعریف یا ویرایش مسیر یادگیری را ندارید." };
    if (message.includes("learning_path_stale_version")) return { error: "این برنامه در پنل دیگری تغییر کرده است. برای جلوگیری از بازنویسی اطلاعات جدید، صفحه را تازه‌سازی کن و تغییرات را دوباره اعمال کن." };
    if (message.includes("learning_path_nodes_have_progress")) return { error: "این ساختار شامل درس‌هایی با پیشرفت ثبت‌شده است. برای حفظ سوابق، ابتدا آن فعالیت‌ها را نگه دار یا فقط عنوان و تنظیماتشان را ویرایش کن." };
    if (message.includes("learning_node_progress_conflict")) return { error: "این تغییر با پیشرفت ثبت‌شده هنرجو ناسازگار است. نوع فعالیت را تغییر نده و هدف شمارشی را کمتر از پیشرفت فعلی قرار نده." };
    if (message.includes("learning_tree_cycle")) return { error: "این تغییر باعث ایجاد چرخه در ساختار درختی می‌شود." };
    if (message.includes("invalid_learning_node_parent")) return { error: "جایگاه والد و فرزند در ساختار معتبر نیست." };
    if (message.includes("learning_node_belongs_to_another_path")) return { error: "شناسه یکی از گره‌ها متعلق به مسیر دیگری است." };
    return { error: pathId ? "ویرایش مسیر انجام نشد. هیچ پیشرفتی بازنشانی نشد؛ اطلاعات را بررسی و دوباره تلاش کنید." : "ثبت مسیر یادگیری انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
  }

  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: pathId ? "تغییرات مسیر ذخیره شد؛ شناسه فعالیت‌های قبلی و پیشرفت هنرجو حفظ شد." : status === "published" ? "مسیر یادگیری منتشر و به هنرجو اختصاص داده شد." : "پیش‌نویس مسیر یادگیری ذخیره شد." };
}


export async function createLearningPathsForStudents(
  formData: FormData,
  studentIds: string[]
): Promise<{ success?: string; error?: string; completedStudentIds?: string[] }> {
  const uniqueStudentIds = [...new Set(studentIds.map((id) => String(id).trim()))];
  if (uniqueStudentIds.length < 2 || uniqueStudentIds.length > 100 || uniqueStudentIds.some((id) => !uuid.test(id))) {
    return { error: "فهرست هنرجویان برای تخصیص گروهی معتبر نیست.", completedStudentIds: [] };
  }
  if (formData.has("path_id")) {
    return { error: "برای ویرایش برنامه موجود، تخصیص گروهی مجاز نیست.", completedStudentIds: [] };
  }
  let sourceNodes: Record<string, unknown>[];
  try {
    const parsed: unknown = JSON.parse(String(formData.get("nodes_json") ?? "[]"));
    if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 200) throw new Error("invalid");
    sourceNodes = parsed as Record<string, unknown>[];
  } catch {
    return { error: "ساختار آموزشی برای تخصیص گروهی معتبر نیست.", completedStudentIds: [] };
  }

  const completedStudentIds: string[] = [];
  for (const studentId of uniqueStudentIds) {
    const idMap = new Map<string, string>();
    for (const node of sourceNodes) idMap.set(String(node.id ?? ""), randomUUID());
    const independentNodes = sourceNodes.map((node) => ({
      ...node,
      id: idMap.get(String(node.id ?? "")),
      parent_id: node.parent_id ? idMap.get(String(node.parent_id)) ?? null : null
    }));
    const itemData = new FormData();
    formData.forEach((value, key) => {
      if (key !== "student_id" && key !== "path_id" && key !== "nodes_json") itemData.append(key, value);
    });
    itemData.set("student_id", studentId);
    itemData.set("nodes_json", JSON.stringify(independentNodes));
    const result = await createLearningPath(itemData);
    if (result.error) {
      return {
        error: completedStudentIds.length
          ? `${completedStudentIds.length.toLocaleString("fa-IR")} هنرجو با موفقیت برنامه گرفتند؛ تخصیص به هنرجوی بعدی انجام نشد. هنرجویان باقی‌مانده همچنان انتخاب شده‌اند. علت: ${result.error}`
          : result.error,
        completedStudentIds
      };
    }
    completedStudentIds.push(studentId);
  }
  return {
    success: `برنامه با ساختار مستقل به ${completedStudentIds.length.toLocaleString("fa-IR")} هنرجو اختصاص داده شد.`,
    completedStudentIds
  };
}

export async function updateLearningPathStatus(pathId: string, status: "published" | "archived"): Promise<Result> {
  if (!uuid.test(pathId) || !["published", "archived"].includes(status)) return { error: "اطلاعات مسیر معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data, error } = await db.rpc("update_learning_path_status", {
    p_path_id: pathId,
    p_status: status
  });
  if (error || data !== true) {
    if (error?.message.includes("student_not_ready")) return { error: "برای انتشار مسیر، حساب هنرجو باید فعال باشد." };
    if (error?.message.includes("not_authorized")) return { error: "دسترسی ویرایش مسیر را ندارید." };
    return { error: "به‌روزرسانی وضعیت مسیر انجام نشد." };
  }
  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: status === "published" ? "مسیر منتشر شد." : "مسیر بایگانی شد." };
}

export async function restoreLearningPath(pathId: string): Promise<Result> {
  if (!uuid.test(pathId)) return { error: "شناسه مسیر معتبر نیست." };
  const supabase = await createClient();
  const db = supabase as unknown as SupabaseClient;
  const { data, error } = await db.rpc("restore_learning_path", { p_path_id: pathId });
  if (error || data !== true) {
    if (error?.message.includes("not_authorized")) return { error: "دسترسی بازگردانی برنامه را ندارید." };
    return { error: "بازگردانی برنامه انجام نشد." };
  }
  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: "برنامه به‌صورت پیش‌نویس بازگردانده شد؛ برای نمایش به هنرجو باید دوباره منتشر شود." };
}
