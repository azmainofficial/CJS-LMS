/**
 * URL-safe slug from a course title (ASCII lowercase, dash-separated).
 * Returns an empty string when the input has no ASCII letters/digits
 * (e.g. a Bengali-only title) — callers must then require an explicit slug.
 */
export function slugify(input: string, maxLength = 80): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}
