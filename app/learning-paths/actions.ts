"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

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
  if (!["academic", "skill", "personal", "professional"].includes(category)) return { error: "دسته‌بندی هدف معتبر نیست." };
  if (!["draft", "published"].includes(status)) return { error: "وضعیت انتشار معتبر نیست." };
  if (!validDate(startsOn) || !validDate(endsOn) || (startsOn && endsOn && endsOn < startsOn)) return { error: "بازه زمانی هدف معتبر نیست." };
  if (!Array.isArray(nodes) || nodes.length < 1 || nodes.length > 200) return { error: "مسیر باید حداقل یک و حداکثر ۲۰۰ سرفصل یا فعالیت داشته باشد." };

  const normalized = nodes.map((raw, index) => {
    const node = raw as Record<string, unknown>;
    const type = String(node.node_type ?? "");
    const group = type === "chapter" || type === "section";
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
      position: index
    };
  });

  const ids = new Set<string>();
  for (const node of normalized) {
    if (!uuid.test(node.id) || ids.has(node.id)) return { error: "شناسه یکی از سرفصل‌ها معتبر یا یکتا نیست." };
    ids.add(node.id);
    if (!node.title || node.title.length > 180 || node.description.length > 1500) return { error: "عنوان یا توضیحات یکی از موارد معتبر نیست." };
    if (!["chapter", "section", "video", "lesson", "task", "practice", "reading", "project", "milestone"].includes(node.node_type)) return { error: "نوع یکی از سرفصل‌ها معتبر نیست." };
    if (node.parent_id && !ids.has(node.parent_id)) return { error: "ابتدا باید فصل یا بخش والد را تعریف کنید." };
    if (node.parent_id) {
      const parent = normalized.find(item => item.id === node.parent_id);
      if (!parent || !["chapter", "section"].includes(parent.node_type)) return { error: "هر فعالیت باید زیرمجموعه یک فصل یا بخش باشد." };
    }
    if (!["chapter", "section"].includes(node.node_type)) {
      if (node.completion_mode === "count") {
        if (!Number.isInteger(node.target_count) || (node.target_count ?? 0) < 1 || (node.target_count ?? 0) > 10000) return { error: "تعداد هدف باید بین ۱ تا ۱۰٬۰۰۰ باشد." };
        if (!node.unit_label || node.unit_label.length > 40) return { error: "واحد شمارش را مشخص کنید؛ مثلاً ویدئو یا تمرین." };
      } else if (node.completion_mode !== "checkbox") return { error: "روش تکمیل فعالیت معتبر نیست." };
    }
    if (node.estimated_minutes !== null && (!Number.isInteger(node.estimated_minutes) || node.estimated_minutes < 1 || node.estimated_minutes > 100000)) return { error: "زمان تخمینی یکی از فعالیت‌ها معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { error: "نشست معتبر نیست؛ دوباره وارد شوید." };
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: "learning_paths.create" });
  if (permissionError || allowed !== true) return { error: "دسترسی تعریف مسیر یادگیری را ندارید." };

  const db = supabase as unknown as SupabaseClient;
  const { error } = await db.rpc("create_learning_path", {
    p_student_id: studentId, p_title: title, p_description: description || null,
    p_category: category, p_status: status, p_starts_on: startsOn || null,
    p_ends_on: endsOn || null, p_nodes: normalized
  });
  if (error) {
    const message = error.message;
    if (message.includes("student_not_ready")) return { error: "برای انتشار هدف، هنرجو باید حساب فعال داشته باشد." };
    if (message.includes("not_authorized")) return { error: "دسترسی تعریف مسیر یادگیری را ندارید." };
    return { error: "ثبت مسیر یادگیری انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
  }

  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: status === "published" ? "مسیر یادگیری منتشر و به هنرجو اختصاص داده شد." : "پیش‌نویس مسیر یادگیری ذخیره شد." };
}

export async function updateLearningPathStatus(pathId: string, status: "published" | "archived"): Promise<Result> {
  if (!uuid.test(pathId) || !["published", "archived"].includes(status)) return { error: "اطلاعات مسیر معتبر نیست." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "ابتدا وارد حساب کاربری شوید." };
  const { data: allowed, error: permissionError } = await supabase.rpc("has_permission", { required_permission: "learning_paths.update" });
  if (permissionError || allowed !== true) return { error: "دسترسی ویرایش مسیر را ندارید." };
  const db = supabase as unknown as SupabaseClient;
  const { data: path, error: pathError } = await db.from("learning_paths").select("id,student_id").eq("id", pathId).maybeSingle();
  if (pathError || !path) return { error: "مسیر یادگیری پیدا نشد یا دسترسی لازم را ندارید." };
  if (status === "published") {
    const { data: student, error: studentError } = await db.from("students").select("auth_user_id,status").eq("id", path.student_id).maybeSingle();
    if (studentError || !student || student.status !== "active" || !student.auth_user_id) return { error: "برای انتشار مسیر، هنرجو باید حساب فعال داشته باشد." };
  }
  const { data, error } = await db.from("learning_paths").update({ status }).eq("id", pathId).select("id").maybeSingle();
  if (error || !data) return { error: "به‌روزرسانی وضعیت مسیر انجام نشد." };
  revalidatePath("/learning-paths");
  revalidatePath("/my-learning");
  return { success: status === "published" ? "مسیر منتشر شد." : "مسیر بایگانی شد." };
}
