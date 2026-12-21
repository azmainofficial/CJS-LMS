/**
 * YouTube URL → 11-character videoId extractor & privacy-enhanced embed helper
 * (docs/08-v1-architecture-blueprint.md §1.2 D10, §6.3, §8 M3).
 */

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/**
 * Extracts a validated 11-character YouTube video ID from a URL or raw ID.
 * Supports watch, youtu.be, embed, shorts, live, and youtube-nocookie URLs.
 * Returns `null` for invalid or non-YouTube inputs.
 */
export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return null;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  let candidate: string | null = null;

  if (host === "youtu.be" || host === "www.youtu.be") {
    candidate = segments[0] ?? null;
  } else if (segments[0] === "watch") {
    candidate = parsed.searchParams.get("v");
  } else if (
    segments[0] === "embed" ||
    segments[0] === "shorts" ||
    segments[0] === "live"
  ) {
    candidate = segments[1] ?? null;
  } else if (segments.length === 0) {
    candidate = parsed.searchParams.get("v");
  }

  if (!candidate || !YOUTUBE_ID_RE.test(candidate)) {
    return null;
  }
  return candidate;
}

/** Privacy-enhanced embed URL (D10: youtube-nocookie.com + rel=0). */
export function toNoCookieEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&playsinline=1`;
}

/** Formats seconds into `m:ss` (or `h:mm:ss` for >= 1 hour). */
export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}
