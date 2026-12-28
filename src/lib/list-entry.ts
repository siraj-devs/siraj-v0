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

const arabicPlural = new Intl.PluralRules("ar");

/** "لا حسابات", "حساب واحد", "حسابان", "3 حسابات", "12 حساباً". */
export function accountCountLabel(count: number): string {
  switch (arabicPlural.select(count)) {
    case "zero":
      return "لا حسابات";
    case "one":
      return "حساب واحد";
    case "two":
      return "حسابان";
    case "few":
      return `${count} حسابات`;
    case "many":
      return `${count} حساباً`;
    default:
      return `${count} حساب`;
  }
}

/** "ملاحظة واحدة", "ملاحظتان", "3 ملاحظات", "12 ملاحظة". */
export function noteCountLabel(count: number): string {
  switch (arabicPlural.select(count)) {
    case "zero":
      return "لا ملاحظات";
    case "one":
      return "ملاحظة واحدة";
    case "two":
      return "ملاحظتان";
    case "few":
      return `${count} ملاحظات`;
    default:
      return `${count} ملاحظة`;
  }
}
