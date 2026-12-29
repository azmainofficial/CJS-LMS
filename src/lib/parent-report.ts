/**
 * v2.2 (docs/11) — Parent Progress Report pure helpers.
 *
 * This module is intentionally free of Node-only imports (no `node:crypto`,
 * no `server-only`) because client components import `buildWhatsAppShareUrl`
 * to render the WhatsApp share link. The SHA-256 + base64url implementations
 * below use only standard JavaScript + Web Crypto globals, so the exact same
 * functions run in Server Components, Server Actions and unit tests.
 */

export const REPORT_TOKEN_BYTES = 32;
export const REPORT_TOKEN_LENGTH = 43; // unpadded base64url of 32 bytes
export const REPORT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const REPORT_LINK_TTL_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Shape shown in the teacher link manager (never contains the raw token or its hash). */
export interface ParentReportLinkSummary {
  id: string;
  createdAt: string; // ISO-8601
  expiresAt: string; // ISO-8601
}

/** Minimal link shape needed to decide whether a parent report link is usable. */
export interface ParentReportLinkState {
  expiresAt: Date;
  revokedAt: Date | null;
}

const BASE64URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;

    out += BASE64URL_ALPHABET.charAt((triplet >> 18) & 63);
    out += BASE64URL_ALPHABET.charAt((triplet >> 12) & 63);
    if (i + 1 < bytes.length) out += BASE64URL_ALPHABET.charAt((triplet >> 6) & 63);
    if (i + 2 < bytes.length) out += BASE64URL_ALPHABET.charAt(triplet & 63);
  }
  return out;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
  0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
  0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
  0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
  0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
  0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
  0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
]);

function rotr(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

/**
 * Generates a fresh parent-report token: 32 cryptographically random bytes,
 * base64url-encoded without padding (43 URL-safe characters).
 */
export function generateReportToken(): string {
  const bytes = new Uint8Array(REPORT_TOKEN_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * SHA-256 digest of the raw token as lowercase hex (exactly 64 chars).
 * Only this digest is ever stored in `parent_report_links.token_hash`.
 */
export function hashReportToken(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  const bitLength = bytes.length * 8;
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(paddedLength - 4, bitLength >>> 0, false);

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
    0x5be0cd19,
  ]);
  const words = new Uint32Array(64);

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      words[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = words[i - 15];
      const w2 = words[i - 2];
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      words[i] = (words[i - 16] + s0 + words[i - 7] + s1) >>> 0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];

    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + SHA256_K[i] + words[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  let hex = "";
  for (let i = 0; i < hash.length; i += 1) {
    hex += hash[i].toString(16).padStart(8, "0");
  }
  return hex;
}

/** Parent-report links expire `REPORT_LINK_TTL_DAYS` (180) days after creation. */
export function reportLinkExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + REPORT_LINK_TTL_DAYS * DAY_MS);
}

/** Active = not revoked and strictly before its expiry instant. */
export function isReportLinkActive(
  link: ParentReportLinkState,
  now: Date = new Date(),
): boolean {
  if (link.revokedAt !== null) return false;
  return link.expiresAt.getTime() > now.getTime();
}

/** Strips formatting and normalizes Bangladeshi local numbers to `8801…`. */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return `880${digits.slice(1)}`;
  if (/^1\d{9}$/.test(digits)) return `880${digits}`;
  return digits;
}

/**
 * Builds a wa.me share URL with an encoded message. Phone normalization:
 * `01XXXXXXXXX` (11 digits) -> `8801XXXXXXXXX`; `1XXXXXXXXX` (10 digits) ->
 * `8801XXXXXXXXX`; anything already starting with `880` or otherwise shaped is
 * kept as its digits (an empty phone yields `https://wa.me/?text=…`).
 */
export function buildWhatsAppShareUrl(phone: string, text: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Extracts the client IP for anonymous rate limiting: prefers Vercel's
 * non-spoofable `x-vercel-forwarded-for`, then first value of
 * `x-forwarded-for`, else `x-real-ip`, else `"unknown"`. The caller hashes it
 * via `buildRateLimitKey` — raw IPs are never stored.
 */
export function clientIpFromHeaders(
  getHeader: (name: string) => string | null,
): string {
  const vercelForwarded = getHeader("x-vercel-forwarded-for");
  const firstVercel = vercelForwarded?.split(",")[0]?.trim();
  if (firstVercel) return firstVercel;

  const forwarded = getHeader("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();
  if (firstForwarded) return firstForwarded;

  const realIp = getHeader("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}
