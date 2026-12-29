/**
 * Content Security Policy helpers shared by `src/proxy.ts` and unit tests.
 *
 * The app uses a per-request nonce for `script-src` (with `'strict-dynamic'`)
 * so production no longer relies on `'unsafe-inline'` for scripts. Next.js
 * extracts the nonce from the incoming `Content-Security-Policy` request
 * header and automatically attaches it to its framework/page scripts.
 *
 * `style-src` intentionally keeps `'unsafe-inline'` because React/Three.js and
 * the framer-motion layouts rely on inline `style` attributes, which cannot be
 * authorized with a nonce.
 */

export const CSP_REQUEST_HEADER = "Content-Security-Policy";

/** Generates a fresh, URL/HTML-safe base64 nonce for a single request. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function buildCspHeader(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://accounts.google.com",
    "img-src 'self' data: blob: https://*.supabase.co https://*.r2.cloudflarestorage.com https://i.ytimg.com https://lh3.googleusercontent.com",
    "media-src 'self' blob: https://*.supabase.co https://*.r2.cloudflarestorage.com",
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
    // `'strict-dynamic'` lets nonce-trusted Next.js bundles dynamically load the
    // YouTube IFrame API; the host allowlist remains for CSP2 browsers. Dev
    // mode additionally needs `'unsafe-eval'` for React callstack reconstruction.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${
      isDev ? " 'unsafe-eval'" : ""
    } https://www.youtube.com https://s.ytimg.com`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self' data: blob:${isDev ? " ws: wss:" : ""} https://*.supabase.co https://*.r2.cloudflarestorage.com`,
  ].join("; ");
}
