/**
 * School-timezone date helpers (docs/08-v1-architecture-blueprint.md §6.7).
 * "Today" is always computed in `APP_TIMEZONE` (default `Asia/Dhaka`),
 * never the browser or UTC timezone.
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDateString(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Returns `YYYY-MM-DD` for the given instant in `APP_TIMEZONE` (default `Asia/Dhaka`). */
export function todayInSchoolTimezone(
  now: Date = new Date(),
  timeZone: string = process.env.APP_TIMEZONE || "Asia/Dhaka",
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}
