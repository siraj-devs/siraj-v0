/** Club storage (المخزن) rules shared by the server actions and the UI. */

export const INVENTORY_PATH = "/dashboard/storage" as const;

/** Supabase Storage bucket for item images (see 20261223090000_inventory.sql). */
export const INVENTORY_IMAGE_BUCKET = "inventory";

/** Same as the bucket's file_size_limit; stays under the 5mb server action limit. */
export const INVENTORY_IMAGE_MAX_BYTES = 4 * 1024 * 1024;

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const INVENTORY_IMAGE_ACCEPT = Object.keys(IMAGE_EXTENSIONS).join(",");

export const INVENTORY_NAME_MAX = 120;
export const INVENTORY_DESCRIPTION_MAX = 1000;
export const INVENTORY_NOTE_MAX = 300;
/** Same as the CHECK on inventory_items.quantity. */
export const INVENTORY_QUANTITY_MAX = 1_000_000;

export type InventoryItem = {
  id: string;
  name: string;
  description: string;
  image_url: string | null;
  quantity: number;
  archived_at: string | null;
};

export type InventoryMovement = {
  id: number;
  /** Positive when added, negative when taken out. */
  delta: number;
  quantity_after: number;
  note: string;
  /** Null when the member no longer exists. */
  member_name: string | null;
  created_at: string;
};

export type MovementKind = "add" | "remove";

export type StockStatus = "available" | "out";

type Validation<T> = { ok: true; value: T } | { ok: false; error: string };

export function stockStatus(quantity: number): StockStatus {
  return quantity > 0 ? "available" : "out";
}

export function validateInventoryItem(input: {
  name: string;
  description: string;
}): Validation<{ name: string; description: string }> {
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name) return { ok: false, error: "اسم العنصر مطلوب" };
  if (name.length > INVENTORY_NAME_MAX) {
    return { ok: false, error: "اسم العنصر طويل جداً" };
  }
  if (description.length > INVENTORY_DESCRIPTION_MAX) {
    return { ok: false, error: "الوصف طويل جداً" };
  }
  return { ok: true, value: { name, description } };
}

/** Quantity a new item starts with; may be zero. */
export function validateStartingQuantity(value: number): Validation<number> {
  if (!Number.isInteger(value) || value < 0) {
    return {
      ok: false,
      error: "الكمية يجب أن تكون عدداً صحيحاً، صفراً أو أكثر",
    };
  }
  if (value > INVENTORY_QUANTITY_MAX) {
    return { ok: false, error: "الكمية كبيرة جداً" };
  }
  return { ok: true, value };
}

/**
 * Applies a movement to `quantity`. The database repeats this check on the
 * live quantity, since another member may have changed it in the meantime.
 */
export function applyMovement(
  quantity: number,
  kind: MovementKind,
  amount: number,
): Validation<{ delta: number; quantity: number }> {
  if (!Number.isInteger(amount) || amount <= 0) {
    return { ok: false, error: "أدخل عدداً صحيحاً أكبر من صفر" };
  }
  const delta = kind === "add" ? amount : -amount;
  const next = quantity + delta;
  if (next < 0) {
    return {
      ok: false,
      error:
        quantity === 0
          ? "نفدت الكمية، لا يوجد ما يُسحب"
          : `لا يمكن سحب أكثر من الكمية المتبقية (${quantity})`,
    };
  }
  if (next > INVENTORY_QUANTITY_MAX) {
    return { ok: false, error: "الكمية كبيرة جداً" };
  }
  return { ok: true, value: { delta, quantity: next } };
}

/** Every movement says why the quantity changed. */
export function validateMovementNote(value: string): Validation<string> {
  const note = value.trim();
  if (!note) return { ok: false, error: "اكتب ملاحظة توضح سبب التغيير" };
  if (note.length > INVENTORY_NOTE_MAX) {
    return { ok: false, error: "الملاحظة طويلة جداً" };
  }
  return { ok: true, value: note };
}

/** File extension for an accepted image type, otherwise null. */
export function inventoryImageExtension(type: string): string | null {
  return Object.hasOwn(IMAGE_EXTENSIONS, type) ? IMAGE_EXTENSIONS[type] : null;
}

/** Why an image can't be uploaded, or null when it can. */
export function inventoryImageError(file: {
  type: string;
  size: number;
}): string | null {
  if (!inventoryImageExtension(file.type)) {
    return "نوع الصورة غير مدعوم. استخدم JPEG أو PNG أو WebP";
  }
  if (file.size > INVENTORY_IMAGE_MAX_BYTES) {
    return "حجم الصورة أكبر من 4 ميغابايت";
  }
  return null;
}

/** Storage object path when `url` points at our bucket, otherwise null. */
export function inventoryImagePath(
  url: string | null | undefined,
): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${INVENTORY_IMAGE_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index < 0) return null;
  return url.slice(index + marker.length).split("?")[0] || null;
}
