/**
 * Format due_date as "01 ربيع الثاني | 24 سبتمبر" (Hijri | Gregorian, Latin digits).
 *
 * The Hijri calendar is always Umm al-Qura, like the dashboard calendar. Plain
 * `islamic` is resolved differently by each browser and server, which put the
 * page a day off from the HTML it was sent with. The time zone is fixed for the
 * same reason.
 */
export function formatSessionDueDate(dueDate: string | Date): string {
  const dateOnly = typeof dueDate === "string" && !dueDate.includes("T");
  const date = dateOnly ? new Date(`${dueDate}T12:00:00Z`) : new Date(dueDate);

  if (Number.isNaN(date.getTime())) return "";

  const timeZone = dateOnly ? "UTC" : "Africa/Casablanca";

  const hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", {
    day: "2-digit",
    month: "long",
    timeZone,
  }).format(date);

  const gregorian = new Intl.DateTimeFormat("ar-u-ca-gregory-nu-latn", {
    day: "numeric",
    month: "long",
    timeZone,
  }).format(date);

  return `${hijri} | ${gregorian}`;
}
