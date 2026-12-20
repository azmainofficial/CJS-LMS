import "server-only";

import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { optionalEnvNumber, requireEnv } from "./env";

/**
 * Cloudflare R2 helper for private student submission media
 * (docs/08-v1-architecture-blueprint.md §6.5).
 *
 * - Bucket stays PRIVATE: media is served only through an authorized route
 *   (`/api/media/[mediaId]`) that 302s to a 60-second signed GET.
 * - Photos only in v1 (D3: `UPLOAD_VIDEO_ENABLED=false`). Photo hard cap 5 MB
 *   before processing, target ≤ 1 MB after client compression + server re-encode (D4).
 * - Object keys: pending/{studentId}/{mediaId} → submissions/{studentId}/{mediaId}.jpg
 *
 * Not wired to routes yet. The upload routes (M5) must additionally enforce:
 * auth + mission access, max 3 photos/submission, ≤ 10 pending per student,
 * HeadObject size/type check, magic-byte check, and server-side re-encode
 * (strips EXIF/GPS) before marking media `ready`.
 */

export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];

export const VIDEO_MIME_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;
export type VideoMimeType = (typeof VIDEO_MIME_TYPES)[number];

export const UPLOAD_URL_TTL_SECONDS = 5 * 60;
export const READ_URL_TTL_SECONDS = 60;
export const MAX_PHOTOS_PER_SUBMISSION = 3;
export const MAX_PENDING_MEDIA_PER_STUDENT = 10;
export const VIDEO_HARD_CAP_BYTES = 25 * 1024 * 1024;

const EXTENSION_BY_MIME: Record<PhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isPhotoMimeType(value: string): value is PhotoMimeType {
  return (PHOTO_MIME_TYPES as readonly string[]).includes(value);
}

export function isVideoMimeType(value: string): value is VideoMimeType {
  return (VIDEO_MIME_TYPES as readonly string[]).includes(value);
}

/** Upload limits from env (see .env.example). */
export function getUploadLimits() {
  return {
    maxPhotoBytes: optionalEnvNumber("MAX_PHOTO_BYTES", 5 * 1024 * 1024),
    targetPhotoBytes: optionalEnvNumber("TARGET_PHOTO_BYTES", 1 * 1024 * 1024),
    videoEnabled: process.env.UPLOAD_VIDEO_ENABLED === "true",
    maxPendingMediaPerStudent: optionalEnvNumber(
      "MAX_PENDING_MEDIA_PER_STUDENT",
      MAX_PENDING_MEDIA_PER_STUDENT,
    ),
  };
}

let cachedClient: S3Client | undefined;

function getR2Client(): S3Client {
  if (!cachedClient) {
    const accountId = requireEnv("R2_ACCOUNT_ID");
    cachedClient = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
        secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
      },
    });
  }
  return cachedClient;
}

function getBucket(): string {
  return requireEnv("R2_BUCKET_NAME");
}

export function pendingMediaKey(studentId: string, mediaId: string): string {
  return `pending/${studentId}/${mediaId}`;
}

export function processedMediaKey(studentId: string, mediaId: string, ext = "jpg"): string {
  return `submissions/${studentId}/${mediaId}.${ext}`;
}

export type PendingPhotoUploadTicket = {
  mediaId: string;
  objectKey: string;
  uploadUrl: string;
  expiresInSeconds: number;
};

/**
 * Creates a presigned PUT for a pending photo upload (5-minute TTL, signed
 * content-type). The MIME type and declared size are validated here, but the
 * route must re-verify the stored object with `headR2Object` afterwards.
 */
export async function createPendingPhotoUploadTicket(input: {
  studentId: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<PendingPhotoUploadTicket> {
  if (!isPhotoMimeType(input.mimeType)) {
    throw new Error(`Unsupported photo type: ${input.mimeType}`);
  }
  const { maxPhotoBytes } = getUploadLimits();
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new Error("sizeBytes must be a positive integer");
  }
  if (input.sizeBytes > maxPhotoBytes) {
    throw new Error(
      `Photo exceeds the ${Math.round(maxPhotoBytes / (1024 * 1024))} MB limit`,
    );
  }

  const mediaId = randomUUID();
  const objectKey = pendingMediaKey(input.studentId, mediaId);
  const command = new PutObjectCommand({
    Bucket: getBucket(),
    Key: objectKey,
    ContentType: input.mimeType,
  });
  const uploadUrl = await getSignedUrl(getR2Client(), command, {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
  });

  return { mediaId, objectKey, uploadUrl, expiresInSeconds: UPLOAD_URL_TTL_SECONDS };
}

export function extensionForPhotoMime(mimeType: PhotoMimeType): string {
  return EXTENSION_BY_MIME[mimeType];
}

/** Short-lived signed GET for authorized media delivery (never public URLs). */
export async function createPresignedReadUrl(objectKey: string): Promise<string> {
  const command = new GetObjectCommand({ Bucket: getBucket(), Key: objectKey });
  return getSignedUrl(getR2Client(), command, { expiresIn: READ_URL_TTL_SECONDS });
}

export async function headR2Object(
  objectKey: string,
): Promise<{ sizeBytes: number; contentType: string }> {
  const result = await getR2Client().send(
    new HeadObjectCommand({ Bucket: getBucket(), Key: objectKey }),
  );
  return { sizeBytes: result.ContentLength ?? 0, contentType: result.ContentType ?? "" };
}

/** Server-side processed object upload (e.g. EXIF-stripped JPEG after re-encode). */
export async function putR2Object(
  objectKey: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: objectKey,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function deleteR2Object(objectKey: string): Promise<void> {
  await getR2Client().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: objectKey }));
}
