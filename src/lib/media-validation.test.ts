import { describe, expect, it } from "vitest";
import { detectPhotoMimeFromMagicBytes } from "./media-validation";

describe("detectPhotoMimeFromMagicBytes", () => {
  it("detects valid JPEG, PNG, and WebP headers", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(detectPhotoMimeFromMagicBytes(jpeg)).toBe("image/jpeg");
    expect(detectPhotoMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectPhotoMimeFromMagicBytes(webp)).toBe("image/webp");
  });

  it("rejects spoofed text, HTML, or truncated payloads", () => {
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const tiny = new Uint8Array([0xff, 0xd8, 0xff]);
    expect(detectPhotoMimeFromMagicBytes(html)).toBeNull();
    expect(detectPhotoMimeFromMagicBytes(tiny)).toBeNull();
  });
});
