/**
 * Civil dates for class tasks.
 * A task date is a calendar day in Africa/Casablanca, never an instant.
 * Adding days uses the UTC calendar as a timezone-free date counter so the
 * result does not depend on the machine zone and does not apply a manual offset.
 */

export const CASABLANCA_TZ = "Africa/Casablanca";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = DATE_ONLY.exec(value.trim().slice(0, 10));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** YYYY-MM-DD in Africa/Casablanca for an instant (default: now). */
export function casablancaDate(instant: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CASABLANCA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("تعذر قراءة تاريخ الدار البيضاء");
  }
  return `${year}-${month}-${day}`;
}

/** Move a civil date by a whole number of calendar days. */
export function addCalendarDays(isoDate: string, days: number): string {
  const parsed = parseDateOnly(isoDate);
  if (!parsed) throw new Error("تاريخ غير صالح");
  const [year, month, day] = parsed.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = shifted.getUTCFullYear();
  const nextMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(shifted.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

/**
 * 0 = Saturday … 6 = Friday.
 * Derived from the civil date (UTC weekday of that calendar day).
 * PostgreSQL `class_task_weekday` uses the same formula.
 */
export function weekdayIndex(isoDate: string): number | null {
  const parsed = parseDateOnly(isoDate);
  if (!parsed) return null;
  const [year, month, day] = parsed.split("-").map(Number);
  const utcDow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (utcDow + 1) % 7;
}

export function formatArabicDayMonth(isoDate: string): string {
  const parsed = parseDateOnly(isoDate);
  if (!parsed) return isoDate;
  const [year, month, day] = parsed.split("-").map(Number);
  const instant = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat("ar", {
    day: "numeric",
    month: "long",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(instant);
}

/** `HH:MM` from a time column, or null. */
export function formatTaskTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  return `${match[1]}:${match[2]}`;
}
