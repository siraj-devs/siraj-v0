"use server";

import {
  requireOwner,
  requirePageAccess,
  requirePageEdit,
} from "@/lib/auth-guards";
import {
  applyMovement,
  INVENTORY_IMAGE_BUCKET,
  INVENTORY_PATH,
  INVENTORY_QUANTITY_MAX,
  inventoryImageError,
  inventoryImageExtension,
  inventoryImagePath,
  validateInventoryItem,
  validateMovementNote,
  validateStartingQuantity,
  type InventoryItem,
  type InventoryMovement,
  type MovementKind,
} from "@/lib/inventory";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

type Result<T = object> =
  | ({ success: true } & T)
  | { success: false; error: string };

const ITEM_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ITEM_COLUMNS = "id, name, description, image_url, quantity, archived_at";

const MOVEMENTS_PAGE_SIZE = 30;

const UNAUTHORIZED = { success: false, error: "غير مصرح" } as const;
const INVALID_ID = { success: false, error: "معرّف غير صالح" } as const;
const NOT_FOUND = {
  success: false,
  error: "هذا العنصر غير موجود أو مؤرشف",
} as const;

function isItemId(value: unknown): value is string {
  return typeof value === "string" && ITEM_ID.test(value);
}

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formImage(formData: FormData) {
  const file = formData.get("image");
  return file instanceof File && file.size > 0 ? file : null;
}

function movementError(error: { message?: string; code?: string }) {
  const message = error.message ?? "";
  if (message.includes("inventory_insufficient_quantity")) {
    return "الكمية المتبقية لا تكفي. حدّث الصفحة لرؤية الكمية الحالية";
  }
  if (message.includes("inventory_item_not_found")) return NOT_FOUND.error;
  // 23514: the CHECK on quantity, i.e. over INVENTORY_QUANTITY_MAX.
  if (error.code === "23514") return "الكمية كبيرة جداً";
  return "تعذر تحديث الكمية";
}

async function uploadImage(file: File): Promise<Result<{ url: string }>> {
  const invalid = inventoryImageError(file);
  if (invalid) return { success: false, error: invalid };

  const path = `${crypto.randomUUID()}.${inventoryImageExtension(file.type)}`;
  const supabase = await createClient();
  const { error } = await supabase.storage
    .from(INVENTORY_IMAGE_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      upsert: false,
    });
  if (error) {
    console.error("Error uploading inventory image:", error);
    return { success: false, error: "تعذر رفع الصورة" };
  }

  const { data } = supabase.storage
    .from(INVENTORY_IMAGE_BUCKET)
    .getPublicUrl(path);
  return { success: true, url: data.publicUrl };
}

/** Best effort: a leftover file is harmless, so failures are only logged. */
async function removeImage(url: string | null) {
  const path = inventoryImagePath(url);
  if (!path) return;
  const supabase = await createClient();
  const { error } = await supabase.storage
    .from(INVENTORY_IMAGE_BUCKET)
    .remove([path]);
  if (error) console.error("Error removing inventory image:", error);
}

async function fetchItems(archived: boolean): Promise<InventoryItem[]> {
  const supabase = await createClient();
  const query = supabase.from("inventory_items").select(ITEM_COLUMNS);
  const { data, error } = await (
    archived
      ? query.not("archived_at", "is", null)
      : query.is("archived_at", null)
  ).order("name", { ascending: true });

  if (error) {
    console.error("Error fetching inventory items:", error);
    throw new Error("تعذر جلب عناصر المخزن");
  }
  return (data ?? []) as InventoryItem[];
}

export async function getInventoryItems(): Promise<InventoryItem[]> {
  await requirePageAccess(INVENTORY_PATH);
  return fetchItems(false);
}

export async function getArchivedInventoryItems(): Promise<InventoryItem[]> {
  await requirePageEdit(INVENTORY_PATH);
  return fetchItems(true);
}

/** Newest first; pass the last movement's id as `before` for the next page. */
export async function getInventoryMovements(
  itemId: string,
  before?: number,
): Promise<Result<{ movements: InventoryMovement[]; hasMore: boolean }>> {
  try {
    await requirePageAccess(INVENTORY_PATH);
  } catch {
    return UNAUTHORIZED;
  }
  if (!isItemId(itemId)) return INVALID_ID;
  if (before !== undefined && !Number.isSafeInteger(before)) return INVALID_ID;

  const supabase = await createClient();
  let query = supabase
    .from("inventory_movements")
    .select("id, delta, quantity_after, note, created_at, members(name)")
    .eq("item_id", itemId)
    .order("id", { ascending: false })
    .limit(MOVEMENTS_PAGE_SIZE + 1);
  if (before !== undefined) query = query.lt("id", before);

  const { data, error } = await query;
  if (error) {
    console.error("Error fetching inventory movements:", error);
    return { success: false, error: "تعذر جلب سجل الحركات" };
  }

  const rows = data ?? [];
  return {
    success: true,
    hasMore: rows.length > MOVEMENTS_PAGE_SIZE,
    movements: rows.slice(0, MOVEMENTS_PAGE_SIZE).map((row) => {
      // Typed as a list without generated DB types; it is a to-one relation.
      const member = row.members as unknown as { name: string } | null;
      return {
        id: row.id,
        delta: row.delta,
        quantity_after: row.quantity_after,
        note: row.note,
        member_name: member?.name ?? null,
        created_at: row.created_at,
      };
    }),
  };
}

/** Fields: name, description, quantity, image (optional file). */
export async function createInventoryItem(formData: FormData): Promise<Result> {
  let memberId: number;
  try {
    memberId = (await requirePageEdit(INVENTORY_PATH)).member.id;
  } catch {
    return UNAUTHORIZED;
  }

  const item = validateInventoryItem({
    name: formText(formData, "name"),
    description: formText(formData, "description"),
  });
  if (!item.ok) return { success: false, error: item.error };
  const quantity = validateStartingQuantity(
    Number(formText(formData, "quantity") || 0),
  );
  if (!quantity.ok) return { success: false, error: quantity.error };

  const file = formImage(formData);
  let imageUrl: string | null = null;
  if (file) {
    const upload = await uploadImage(file);
    if (!upload.success) return upload;
    imageUrl = upload.url;
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_inventory_item", {
    p_name: item.value.name,
    p_description: item.value.description,
    p_image_url: imageUrl,
    p_quantity: quantity.value,
    p_note: "الكمية الأولى",
    p_member_id: memberId,
  });
  if (error) {
    console.error("Error creating inventory item:", error);
    await removeImage(imageUrl);
    return { success: false, error: "تعذر إضافة العنصر" };
  }

  revalidatePath(INVENTORY_PATH);
  return { success: true };
}

/**
 * Fields: name, description, image (optional new file), removeImage ("1").
 * The quantity only changes through `recordInventoryMovement`.
 */
export async function updateInventoryItem(
  id: string,
  formData: FormData,
): Promise<Result> {
  try {
    await requirePageEdit(INVENTORY_PATH);
  } catch {
    return UNAUTHORIZED;
  }
  if (!isItemId(id)) return INVALID_ID;

  const item = validateInventoryItem({
    name: formText(formData, "name"),
    description: formText(formData, "description"),
  });
  if (!item.ok) return { success: false, error: item.error };

  const supabase = await createClient();
  const { data: current, error: fetchError } = await supabase
    .from("inventory_items")
    .select("image_url")
    .eq("id", id)
    .is("archived_at", null)
    .maybeSingle();
  if (fetchError) {
    console.error("Error fetching inventory item:", fetchError);
    return { success: false, error: "تعذر حفظ التعديلات" };
  }
  if (!current) return NOT_FOUND;

  const previousUrl = current.image_url as string | null;
  const file = formImage(formData);
  let imageUrl = formText(formData, "removeImage") === "1" ? null : previousUrl;
  let uploadedUrl: string | null = null;
  if (file) {
    const upload = await uploadImage(file);
    if (!upload.success) return upload;
    imageUrl = uploadedUrl = upload.url;
  }

  const { data, error } = await supabase
    .from("inventory_items")
    .update({
      ...item.value,
      image_url: imageUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .is("archived_at", null)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("Error updating inventory item:", error);
    await removeImage(uploadedUrl);
    return error ? { success: false, error: "تعذر حفظ التعديلات" } : NOT_FOUND;
  }

  if (previousUrl !== imageUrl) await removeImage(previousUrl);
  revalidatePath(INVENTORY_PATH);
  return { success: true };
}

export async function recordInventoryMovement(input: {
  itemId: string;
  kind: MovementKind;
  amount: number;
  note: string;
}): Promise<Result<{ quantity: number }>> {
  let memberId: number;
  try {
    memberId = (await requirePageEdit(INVENTORY_PATH)).member.id;
  } catch {
    return UNAUTHORIZED;
  }
  if (!isItemId(input.itemId)) return INVALID_ID;
  if (input.kind !== "add" && input.kind !== "remove") {
    return { success: false, error: "نوع الحركة غير صالح" };
  }
  const note = validateMovementNote(String(input.note ?? ""));
  if (!note.ok) return { success: false, error: note.error };
  // Checks the amount only; the database compares it with the live quantity.
  const movement = applyMovement(
    input.kind === "add" ? 0 : INVENTORY_QUANTITY_MAX,
    input.kind,
    input.amount,
  );
  if (!movement.ok) return { success: false, error: movement.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_inventory_movement", {
    p_item_id: input.itemId,
    p_delta: movement.value.delta,
    p_note: note.value,
    p_member_id: memberId,
  });
  if (error) {
    console.error("Error recording inventory movement:", error);
    return { success: false, error: movementError(error) };
  }

  revalidatePath(INVENTORY_PATH);
  return { success: true, quantity: Number(data) };
}

/** Soft delete: hides the item and freezes its quantity, keeping the history. */
export async function setInventoryItemArchived(
  id: string,
  archived: boolean,
): Promise<Result> {
  try {
    await requirePageEdit(INVENTORY_PATH);
  } catch {
    return UNAUTHORIZED;
  }
  if (!isItemId(id)) return INVALID_ID;

  const now = new Date().toISOString();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_items")
    .update({ archived_at: archived ? now : null, updated_at: now })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("Error archiving inventory item:", error);
    return {
      success: false,
      error: archived ? "تعذرت أرشفة العنصر" : "تعذرت استعادة العنصر",
    };
  }
  if (!data?.length) return { success: false, error: "هذا العنصر غير موجود" };

  revalidatePath(INVENTORY_PATH);
  return { success: true };
}

/** Owner only: removes the item, its history and its image for good. */
export async function deleteInventoryItem(id: string): Promise<Result> {
  try {
    await requireOwner();
  } catch {
    return UNAUTHORIZED;
  }
  if (!isItemId(id)) return INVALID_ID;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_items")
    .delete()
    .eq("id", id)
    .select("image_url");
  if (error) {
    console.error("Error deleting inventory item:", error);
    return { success: false, error: "تعذر حذف العنصر" };
  }
  if (!data?.length) return { success: false, error: "هذا العنصر غير موجود" };

  await removeImage(data[0].image_url as string | null);
  revalidatePath(INVENTORY_PATH);
  return { success: true };
}
