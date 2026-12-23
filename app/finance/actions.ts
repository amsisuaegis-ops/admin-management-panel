"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Result = { success?: string; error?: string };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const paymentMethods = ["cash", "card", "bank_transfer", "other"] as const;
const transactionTypes = ["income", "expense"] as const;

function value(formData: FormData, key: string) {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry.trim() : "";
}

async function authorized(permission: string) {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || typeof userId !== "string") return { error: "نشست کاربری معتبر نیست؛ دوباره وارد شوید." } as const;
  const { data: allowed, error } = await supabase.rpc("has_permission", { required_permission: permission });
  if (error || allowed !== true) return { error: "برای این عملیات دسترسی لازم را ندارید." } as const;
  return { supabase, userId } as const;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function saveFinanceTransaction(formData: FormData): Promise<Result> {
  const id = value(formData, "id");
  const transactionType = value(formData, "transaction_type");
  const title = value(formData, "title");
  const category = value(formData, "category");
  const rawAmount = value(formData, "amount_toman");
  const transactionDate = value(formData, "transaction_date");
  const paymentMethod = value(formData, "payment_method");
  const referenceNumber = value(formData, "reference_number");
  const description = value(formData, "description");
  const amount = Number(rawAmount);

  if (id && !uuidPattern.test(id)) return { error: "شناسه ثبت مالی معتبر نیست." };
  if (!(transactionTypes as readonly string[]).includes(transactionType)) return { error: "نوع تراکنش معتبر نیست." };
  if (title.length < 2 || title.length > 140) return { error: "عنوان باید بین ۲ تا ۱۴۰ نویسه باشد." };
  if (category.length < 2 || category.length > 80) return { error: "دسته‌بندی باید بین ۲ تا ۸۰ نویسه باشد." };
  if (!/^\d{1,15}$/.test(rawAmount) || !Number.isSafeInteger(amount) || amount <= 0) return { error: "مبلغ باید عدد صحیح مثبت و به تومان باشد." };
  if (!validDate(transactionDate)) return { error: "تاریخ تراکنش معتبر نیست." };
  if (!(paymentMethods as readonly string[]).includes(paymentMethod)) return { error: "روش پرداخت معتبر نیست." };
  if (referenceNumber.length > 120 || description.length > 1000) return { error: "طول توضیحات یا شناسه پیگیری بیش از حد مجاز است." };

  const auth = await authorized(id ? "finance.update" : "finance.create");
  if ("error" in auth) return auth;

  const payload = {
    transaction_type: transactionType,
    title,
    category,
    amount_toman: amount,
    transaction_date: transactionDate,
    payment_method: paymentMethod,
    reference_number: referenceNumber || null,
    description: description || null
  };

  if (id) {
    const { data, error } = await auth.supabase.from("finance_transactions")
      .update(payload).eq("id", id).select("id").maybeSingle();
    if (error) return { error: "ویرایش ثبت مالی انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
    if (!data) return { error: "ثبت مالی پیدا نشد یا مجوز ویرایش آن را ندارید." };
  } else {
    const { error } = await auth.supabase.from("finance_transactions")
      .insert({ ...payload, created_by: auth.userId });
    if (error) return { error: "ثبت تراکنش انجام نشد؛ اطلاعات و دسترسی را بررسی کنید." };
  }

  revalidatePath("/finance");
  revalidatePath("/");
  revalidatePath("/reports");
  return { success: id ? "ثبت مالی به‌روزرسانی شد." : "تراکنش با موفقیت ثبت شد." };
}

export async function deleteFinanceTransaction(id: string): Promise<Result> {
  if (!uuidPattern.test(id)) return { error: "شناسه ثبت مالی معتبر نیست." };
  const auth = await authorized("finance.delete");
  if ("error" in auth) return auth;
  const { data, error } = await auth.supabase.from("finance_transactions")
    .delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: "حذف ثبت مالی انجام نشد." };
  if (!data) return { error: "ثبت مالی پیدا نشد یا مجوز حذف آن را ندارید." };
  revalidatePath("/finance");
  revalidatePath("/");
  revalidatePath("/reports");
  return { success: "ثبت مالی حذف شد." };
}
