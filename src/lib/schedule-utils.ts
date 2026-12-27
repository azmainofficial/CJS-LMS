/** Client-safe pure helpers for mission scheduling & CSV exports (v2.1). */

export function parseScheduleInput(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

/**
 * RFC-4180 CSV cell escaping with formula-injection neutralization
 * (prefixes leading =, +, -, @ with a single quote for Excel/Sheets safety).
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
