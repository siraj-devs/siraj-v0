"use server";

import {
  requireOwner,
  requirePageAccess,
  requirePageEdit,
} from "@/lib/auth-guards";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const FINANCE_PATH = "/dashboard/finance" as const;

export type TransactionType = "income" | "expense";

export type ClubTransaction = {
  id: number;
  due_at: string;
  amount: number;
  type: TransactionType;
  note: string;
};

type TransactionInput = Omit<ClubTransaction, "id">;

function validateTransaction(
  input: TransactionInput,
): { ok: true; value: TransactionInput } | { ok: false; error: string } {
  const due_at = input.due_at?.trim();
  const note = input.note?.trim() ?? "";
  const amount = Number(input.amount);
  const type = input.type;

  if (!due_at) return { ok: false, error: "تاريخ الاستحقاق مطلوب" };
  if (type !== "income" && type !== "expense")
    return { ok: false, error: "نوع المعاملة غير صالح" };
  if (!Number.isFinite(amount) || amount <= 0)
    return { ok: false, error: "المبلغ يجب أن يكون أكبر من صفر" };
  if (note.length > 500) return { ok: false, error: "الملاحظة طويلة جداً" };

  return { ok: true, value: { due_at, amount, type, note } };
}

export async function getTransactions(): Promise<ClubTransaction[]> {
  await requirePageAccess(FINANCE_PATH);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("transactions")
    .select("id, due_at, amount, type, note")
    .order("due_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    console.error("Error fetching transactions:", error);
    throw new Error("تعذر جلب المعاملات");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    due_at: row.due_at,
    amount: Number(row.amount),
    type: row.type as TransactionType,
    note: row.note ?? "",
  }));
}

export async function createTransaction(
  input: TransactionInput,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit(FINANCE_PATH);

    const transaction = validateTransaction(input);
    if (!transaction.ok) return { success: false, error: transaction.error };

    const supabase = await createClient();
    const { error } = await supabase
      .from("transactions")
      .insert(transaction.value);

    if (error) {
      console.error("Error creating transaction:", error);
      return { success: false, error: "تعذر حفظ المعاملة" };
    }

    revalidatePath("/dashboard/finance");
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

/** Owner only: members with an edit grant can add and delete, not edit. */
export async function updateTransaction(
  id: number,
  input: TransactionInput,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requireOwner();

    if (!id || !Number.isFinite(id))
      return { success: false, error: "معرّف غير صالح" };
    const transaction = validateTransaction(input);
    if (!transaction.ok) return { success: false, error: transaction.error };

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("transactions")
      .update(transaction.value)
      .eq("id", id)
      .select("id");

    if (error) {
      console.error("Error updating transaction:", error);
      return { success: false, error: "تعذر حفظ التعديلات" };
    }
    if (!data?.length)
      return { success: false, error: "هذه المعاملة غير موجودة" };

    revalidatePath("/dashboard/finance");
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function deleteTransaction(
  id: number,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await requirePageEdit(FINANCE_PATH);

    if (!id || !Number.isFinite(id))
      return { success: false, error: "معرّف غير صالح" };

    const supabase = await createClient();
    const { error } = await supabase.from("transactions").delete().eq("id", id);

    if (error) {
      console.error("Error deleting transaction:", error);
      return { success: false, error: "تعذر حذف المعاملة" };
    }

    revalidatePath("/dashboard/finance");
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}
