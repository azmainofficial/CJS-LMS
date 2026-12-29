import "server-only";

import { deleteLocalMedia, isR2Configured } from "./local-media";
import { deleteR2Object, isPhotoMimeType, isVideoMimeType, processedMediaKey } from "./r2";

const DEFAULT_BUCKET = "student-submissions";

/**
 * Compact 12 MB video cap (480p–720p, up to 60 s) so 50+ concurrent students
 * stay comfortably under Supabase's 1 GB free-tier bucket (~400–500 MB active).
 */
export const MAX_COMPRESSED_VIDEO_BYTES = 12 * 1024 * 1024;

function getSupabaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
}

function getSupabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();
}

export function getSupabaseBucket(): string {
  return (process.env.SUPABASE_STORAGE_BUCKET ?? DEFAULT_BUCKET).trim() || DEFAULT_BUCKET;
}

/** True when Supabase Storage server credentials are configured. */
export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}

function encodeObjectPath(objectKey: string): string {
  return objectKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const secret = getSupabaseSecretKey();
  return {
    apikey: secret,
    Authorization: `Bearer ${secret}`,
    ...extra,
  };
}

/** Maps any supported photo or video MIME type to a clean file extension. */
export function extensionForMediaMime(mimeType: string): string {
  if (isPhotoMimeType(mimeType)) {
    if (mimeType === "image/webp") return "webp";
    if (mimeType === "image/png") return "png";
    return "jpg";
  }
  if (isVideoMimeType(mimeType)) {
    if (mimeType === "video/webm") return "webm";
    if (mimeType === "video/quicktime") return "mov";
    return "mp4";
  }
  return "bin";
}

export function mediaObjectKey(studentId: string, mediaId: string, mimeType: string): string {
  return processedMediaKey(studentId, mediaId, extensionForMediaMime(mimeType));
}

/** Uploads bytes directly to the private Supabase Storage bucket (server-side). */
export async function putSupabaseObject(
  objectKey: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  const baseUrl = getSupabaseUrl();
  const bucket = encodeURIComponent(getSupabaseBucket());
  const url = `${baseUrl}/storage/v1/object/${bucket}/${encodeObjectPath(objectKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": contentType,
      "x-upsert": "true",
    }),
    body: Buffer.from(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase Storage upload failed (${res.status}): ${detail}`);
  }
}

/**
 * Generates a short-lived signed upload URL for direct browser → Supabase Storage
 * uploads (bypasses Vercel's 4.5 MB serverless body limit for student videos).
 */
export async function createSupabaseSignedUploadUrl(
  objectKey: string,
): Promise<{ signedUrl: string; token: string }> {
  const baseUrl = getSupabaseUrl();
  const bucket = encodeURIComponent(getSupabaseBucket());
  const url = `${baseUrl}/storage/v1/object/upload/sign/${bucket}/${encodeObjectPath(objectKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": "application/json",
      "x-upsert": "true",
    }),
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase signed upload URL failed (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as { url?: string; token?: string };
  if (!data.url) {
    throw new Error("Supabase signed upload response missing url");
  }
  const signedUrl = data.url.startsWith("http")
    ? data.url
    : `${baseUrl}/storage/v1${data.url.startsWith("/") ? "" : "/"}${data.url}`;

  return { signedUrl, token: data.token ?? "" };
}

/** Generates a short-lived signed GET URL (optional forced attachment download). */
export async function createSupabaseSignedReadUrl(
  objectKey: string,
  expiresInSeconds = 120,
  downloadFilename?: string,
): Promise<string> {
  const baseUrl = getSupabaseUrl();
  const bucket = encodeURIComponent(getSupabaseBucket());
  const url = `${baseUrl}/storage/v1/object/sign/${bucket}/${encodeObjectPath(objectKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ expiresIn: expiresInSeconds }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase signed read URL failed (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
  const relative = data.signedURL ?? data.signedUrl;
  if (!relative) {
    throw new Error("Supabase signed read response missing signedURL");
  }

  const full = relative.startsWith("http")
    ? relative
    : `${baseUrl}/storage/v1${relative.startsWith("/") ? "" : "/"}${relative}`;

  if (downloadFilename) {
    const parsed = new URL(full);
    parsed.searchParams.set("download", downloadFilename);
    return parsed.toString();
  }
  return full;
}

/**
 * Probes an uploaded object in the private Supabase Storage bucket using a
 * single range GET (`bytes=0-63`) to verify existence, total stored byte size,
 * and leading magic bytes before marking a direct video upload as `ready`.
 */
export async function inspectSupabaseObject(
  objectKey: string,
  headerByteCount = 64,
): Promise<{ exists: boolean; sizeBytes: number; headerBytes: Uint8Array }> {
  const baseUrl = getSupabaseUrl();
  const bucket = encodeURIComponent(getSupabaseBucket());
  const url = `${baseUrl}/storage/v1/object/${bucket}/${encodeObjectPath(objectKey)}`;
  const endByte = Math.max(15, headerByteCount - 1);

  const res = await fetch(url, {
    method: "GET",
    headers: authHeaders({
      Range: `bytes=0-${endByte}`,
    }),
    cache: "no-store",
  });

  if (res.status === 404 || res.status === 400) {
    return { exists: false, sizeBytes: 0, headerBytes: new Uint8Array() };
  }

  if (!res.ok && res.status !== 206) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase inspect failed (${res.status}): ${detail}`);
  }

  const headerBytes = new Uint8Array(await res.arrayBuffer()).slice(0, headerByteCount);

  // Parse total size from `Content-Range: bytes 0-63/<total>` (206) or `Content-Length` (200)
  const contentRange = res.headers.get("content-range") ?? "";
  const rangeMatch = contentRange.match(/\/(\d+)$/);
  let sizeBytes = rangeMatch ? Number.parseInt(rangeMatch[1], 10) : Number.NaN;
  if (!Number.isFinite(sizeBytes)) {
    const contentLength = res.headers.get("content-length") ?? "";
    sizeBytes = contentLength ? Number.parseInt(contentLength, 10) : headerBytes.byteLength;
  }

  return {
    exists: true,
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
    headerBytes,
  };
}

/** Deletes an object from the private Supabase Storage bucket (idempotent). */
export async function deleteSupabaseObject(objectKey: string): Promise<void> {
  const baseUrl = getSupabaseUrl();
  const bucket = encodeURIComponent(getSupabaseBucket());
  const url = `${baseUrl}/storage/v1/object/${bucket}`;

  const res = await fetch(url, {
    method: "DELETE",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: [objectKey] }),
  });

  if (!res.ok && res.status !== 404) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase delete failed (${res.status}): ${detail}`);
  }
}

/**
 * Deletes a stored student media file across whichever backend is active
 * (Supabase Storage -> Cloudflare R2 -> Local disk).
 */
export async function deleteStoredMediaObject(
  studentId: string,
  mediaId: string,
  mimeType: string,
): Promise<void> {
  const key = mediaObjectKey(studentId, mediaId, mimeType);
  if (isSupabaseStorageConfigured()) {
    await deleteSupabaseObject(key);
    return;
  }
  if (isR2Configured()) {
    await deleteR2Object(key);
    return;
  }
  await deleteLocalMedia(key);
}
