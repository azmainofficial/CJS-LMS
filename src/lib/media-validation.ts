/**
 * Pure magic-byte verification for uploaded photos and videos (docs/08 §6.5, §9).
 * Prevents MIME spoofing (e.g. HTML/script/binary renamed to .jpg or .mp4).
 */

export type DetectedPhotoMime = "image/jpeg" | "image/png" | "image/webp";
export type DetectedVideoMime = "video/mp4" | "video/webm" | "video/quicktime";

export function detectPhotoMimeFromMagicBytes(bytes: Uint8Array): DetectedPhotoMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

const ALLOWED_MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "M4V ",
  "m4v ",
  "M4VH",
  "M4VP",
  "3gp4",
  "3gp5",
  "3gp6",
  "3g2a",
  "dash",
  "msnv",
  "mp71",
]);

/**
 * Detects real video container magic bytes:
 * - WebM / Matroska EBML header: 1A 45 DF A3
 * - MP4 / QuickTime ISO BMFF `ftyp` box at bytes 4..7 with a known video brand
 */
export function detectVideoMimeFromMagicBytes(bytes: Uint8Array): DetectedVideoMime | null {
  if (bytes.length < 12) return null;

  // WebM / EBML: 1A 45 DF A3
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return "video/webm";
  }

  // ISO BMFF (MP4 / QuickTime): [size:4]["ftyp":4][major_brand:4]
  if (
    bytes[4] === 0x66 && // 'f'
    bytes[5] === 0x74 && // 't'
    bytes[6] === 0x79 && // 'y'
    bytes[7] === 0x70 // 'p'
  ) {
    const boxSize =
      ((bytes[0] << 24) >>> 0) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3];
    if (boxSize !== 0 && boxSize < 12) return null;

    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === "qt  ") {
      return "video/quicktime";
    }
    if (ALLOWED_MP4_BRANDS.has(brand)) {
      return "video/mp4";
    }
  }

  return null;
}

/**
 * Checks whether the detected container matches the declared video MIME type.
 * MP4 and QuickTime share the ISO BMFF container and are treated as mutually
 * compatible across iOS/Android/desktop recorders; WebM must match WebM.
 */
export function isCompatibleVideoMime(
  declaredMime: string,
  detectedMime: DetectedVideoMime,
): boolean {
  if (declaredMime === "video/webm") return detectedMime === "video/webm";
  if (declaredMime === "video/mp4" || declaredMime === "video/quicktime") {
    return detectedMime === "video/mp4" || detectedMime === "video/quicktime";
  }
  return false;
}

export type VideoProbeError = "uploadFailed" | "videoTooLarge" | "unsupportedVideoType";

export type VideoProbeValidationResult =
  | { ok: true; detectedMime: DetectedVideoMime; sizeBytes: number }
  | { ok: false; error: VideoProbeError };

/**
 * Pure server-side verification for completed direct video uploads:
 * confirms existence, non-empty size within cap, and real video magic bytes.
 */
export function validateUploadedVideoProbe(probe: {
  exists: boolean;
  sizeBytes: number;
  maxBytes: number;
  declaredMime: string;
  headerBytes: Uint8Array;
}): VideoProbeValidationResult {
  if (!probe.exists) {
    return { ok: false, error: "uploadFailed" };
  }
  if (!Number.isFinite(probe.sizeBytes) || probe.sizeBytes <= 0 || probe.sizeBytes > probe.maxBytes) {
    return { ok: false, error: "videoTooLarge" };
  }
  const detectedMime = detectVideoMimeFromMagicBytes(probe.headerBytes);
  if (!detectedMime || !isCompatibleVideoMime(probe.declaredMime, detectedMime)) {
    return { ok: false, error: "unsupportedVideoType" };
  }
  return { ok: true, detectedMime, sizeBytes: probe.sizeBytes };
}
