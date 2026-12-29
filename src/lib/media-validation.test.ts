import { describe, expect, it } from "vitest";
import {
  detectPhotoMimeFromMagicBytes,
  detectVideoMimeFromMagicBytes,
  validateUploadedVideoProbe,
} from "./media-validation";

const MP4_ISOM_HEADER = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, // size = 24
  0x66, 0x74, 0x79, 0x70, // "ftyp"
  0x69, 0x73, 0x6f, 0x6d, // "isom"
  0x00, 0x00, 0x02, 0x00,
]);

const MOV_QT_HEADER = new Uint8Array([
  0x00, 0x00, 0x00, 0x14, // size = 20
  0x66, 0x74, 0x79, 0x70, // "ftyp"
  0x71, 0x74, 0x20, 0x20, // "qt  "
  0x20, 0x05, 0x03, 0x00,
]);

const WEBM_EBML_HEADER = new Uint8Array([
  0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81,
]);

const AVIF_FTYP_HEADER = new Uint8Array([
  0x00, 0x00, 0x00, 0x18,
  0x66, 0x74, 0x79, 0x70, // "ftyp"
  0x61, 0x76, 0x69, 0x66, // "avif" (image, not video)
]);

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

describe("detectVideoMimeFromMagicBytes", () => {
  it("detects valid MP4, QuickTime MOV, and WebM container headers", () => {
    expect(detectVideoMimeFromMagicBytes(MP4_ISOM_HEADER)).toBe("video/mp4");
    expect(detectVideoMimeFromMagicBytes(MOV_QT_HEADER)).toBe("video/quicktime");
    expect(detectVideoMimeFromMagicBytes(WEBM_EBML_HEADER)).toBe("video/webm");
  });

  it("rejects HTML, SVG, PNG, non-video ftyp (AVIF), and truncated headers", () => {
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>");
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const tiny = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);

    expect(detectVideoMimeFromMagicBytes(html)).toBeNull();
    expect(detectVideoMimeFromMagicBytes(svg)).toBeNull();
    expect(detectVideoMimeFromMagicBytes(png)).toBeNull();
    expect(detectVideoMimeFromMagicBytes(AVIF_FTYP_HEADER)).toBeNull();
    expect(detectVideoMimeFromMagicBytes(tiny)).toBeNull();
  });
});

describe("validateUploadedVideoProbe", () => {
  const MAX_BYTES = 12 * 1024 * 1024;

  it("accepts existing, in-bounds MP4/MOV/WebM videos", () => {
    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 2_500_000,
        maxBytes: MAX_BYTES,
        declaredMime: "video/mp4",
        headerBytes: MP4_ISOM_HEADER,
      }),
    ).toEqual({ ok: true, detectedMime: "video/mp4", sizeBytes: 2_500_000 });

    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 1_024_000,
        maxBytes: MAX_BYTES,
        declaredMime: "video/quicktime",
        headerBytes: MOV_QT_HEADER,
      }),
    ).toEqual({ ok: true, detectedMime: "video/quicktime", sizeBytes: 1_024_000 });

    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 900_000,
        maxBytes: MAX_BYTES,
        declaredMime: "video/webm",
        headerBytes: WEBM_EBML_HEADER,
      }),
    ).toEqual({ ok: true, detectedMime: "video/webm", sizeBytes: 900_000 });
  });

  it("rejects missing objects", () => {
    expect(
      validateUploadedVideoProbe({
        exists: false,
        sizeBytes: 0,
        maxBytes: MAX_BYTES,
        declaredMime: "video/mp4",
        headerBytes: new Uint8Array(),
      }),
    ).toEqual({ ok: false, error: "uploadFailed" });
  });

  it("rejects empty or oversized files", () => {
    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 0,
        maxBytes: MAX_BYTES,
        declaredMime: "video/mp4",
        headerBytes: MP4_ISOM_HEADER,
      }),
    ).toEqual({ ok: false, error: "videoTooLarge" });

    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: MAX_BYTES + 1,
        maxBytes: MAX_BYTES,
        declaredMime: "video/mp4",
        headerBytes: MP4_ISOM_HEADER,
      }),
    ).toEqual({ ok: false, error: "videoTooLarge" });
  });

  it("rejects spoofed MIME bytes and incompatible container/MIME pairs", () => {
    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 512,
        maxBytes: MAX_BYTES,
        declaredMime: "video/mp4",
        headerBytes: new TextEncoder().encode("<html><script>alert(1)</script></html>"),
      }),
    ).toEqual({ ok: false, error: "unsupportedVideoType" });

    expect(
      validateUploadedVideoProbe({
        exists: true,
        sizeBytes: 512,
        maxBytes: MAX_BYTES,
        declaredMime: "video/webm",
        headerBytes: MP4_ISOM_HEADER,
      }),
    ).toEqual({ ok: false, error: "unsupportedVideoType" });
  });
});
