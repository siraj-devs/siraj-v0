import { arabicCount } from "@/lib/arabic-count";

export type ListEntryPriority = "none" | "high" | "medium" | "low";

export const LIST_ENTRY_PRIORITIES: ListEntryPriority[] = [
  "none",
  "high",
  "medium",
  "low",
];

export const LIST_ENTRY_PRIORITY_LABELS: Record<ListEntryPriority, string> = {
  none: "بدون",
  high: "عالية",
  medium: "متوسطة",
  low: "منخفضة",
};

export function isListEntryPriority(
  value: unknown,
): value is ListEntryPriority {
  return (
    value === "none" ||
    value === "high" ||
    value === "medium" ||
    value === "low"
  );
}

export function resolveListEntryPriority(value: unknown): ListEntryPriority {
  return isListEntryPriority(value) ? value : "none";
}

/** "لا حسابات", "حساب واحد", "حسابان", "3 حسابات", "12 حساباً". */
export function accountCountLabel(count: number): string {
  return arabicCount(count, {
    zero: "لا حسابات",
    one: "حساب واحد",
    two: "حسابان",
    few: "حسابات",
    many: "حساباً",
    other: "حساب",
  });
}

/** "ملاحظة واحدة", "ملاحظتان", "3 ملاحظات", "12 ملاحظة". */
export function noteCountLabel(count: number): string {
  return arabicCount(count, {
    zero: "لا ملاحظات",
    one: "ملاحظة واحدة",
    two: "ملاحظتان",
    few: "ملاحظات",
    many: "ملاحظة",
    other: "ملاحظة",
  });
}
