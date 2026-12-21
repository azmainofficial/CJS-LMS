import "server-only";

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), ".local-data", "uploads");

/** True when all Cloudflare R2 env vars are configured. */
export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim(),
  );
}

function resolveSafeLocalPath(objectKey: string): string {
  const normalized = path.normalize(objectKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(LOCAL_UPLOAD_ROOT, normalized);
  if (
    fullPath !== LOCAL_UPLOAD_ROOT &&
    !fullPath.startsWith(LOCAL_UPLOAD_ROOT + path.sep)
  ) {
    throw new Error("Invalid media path");
  }
  return fullPath;
}

export async function writeLocalMedia(objectKey: string, bytes: Uint8Array): Promise<void> {
  const target = resolveSafeLocalPath(objectKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
}

export async function readLocalMedia(objectKey: string): Promise<Buffer | null> {
  try {
    return await readFile(resolveSafeLocalPath(objectKey));
  } catch {
    return null;
  }
}

export async function deleteLocalMedia(objectKey: string): Promise<void> {
  try {
    await unlink(resolveSafeLocalPath(objectKey));
  } catch {
    // Ignore missing files
  }
}
