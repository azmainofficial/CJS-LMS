import { describe, expect, it } from "vitest";
import { buildCspHeader, generateNonce } from "@/lib/csp";

describe("CSP nonce helpers", () => {
  it("generates unique base64 nonces of sufficient entropy", () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });

  it("builds a strict-dynamic script-src with the nonce and no unsafe-inline", () => {
    const nonce = "abcdefghijklmnopqrstuv==";
    const prod = buildCspHeader(nonce, false);
    const scriptSrc = prod.split("; ").find((d) => d.startsWith("script-src "));

    expect(scriptSrc).toContain(`'nonce-${nonce}'`);
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    // Existing video + upload/network allowlists are preserved.
    expect(prod).toContain("frame-src https://www.youtube-nocookie.com https://www.youtube.com");
    expect(prod).toContain("https://*.supabase.co");
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("object-src 'none'");
  });

  it("allows eval and websockets only in development", () => {
    const dev = buildCspHeader("nonce-value", true);
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("ws: wss:");
    expect(dev).toContain("'nonce-nonce-value'");
  });
});
