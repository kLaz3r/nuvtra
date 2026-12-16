import { describe, expect, it } from "vitest";
import { detectImageType, MAX_IMAGE_SIZE, validateImageFile } from "~/lib/upload";

describe("validateImageFile", () => {
  it("accepts supported image types under the size limit", () => {
    expect(validateImageFile({ type: "image/png", size: 1024 })).toEqual({
      valid: true,
    });
    expect(validateImageFile({ type: "image/jpeg", size: MAX_IMAGE_SIZE })).toEqual({
      valid: true,
    });
  });

  it("rejects non-image files", () => {
    const result = validateImageFile({ type: "text/plain", size: 100 });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toContain("doar imagini");
  });

  it("rejects files over 4MB and empty files", () => {
    const tooBig = validateImageFile({
      type: "image/png",
      size: MAX_IMAGE_SIZE + 1,
    });
    expect(tooBig.valid).toBe(false);
    if (!tooBig.valid) expect(tooBig.error).toContain("4MB");

    const empty = validateImageFile({ type: "image/png", size: 0 });
    expect(empty.valid).toBe(false);
  });
});

describe("detectImageType", () => {
  it("detects real image signatures from bytes", () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    expect(detectImageType(png)).toBe("image/png");
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "image/jpeg",
    );
    expect(
      detectImageType(new TextEncoder().encode("GIF89a......")),
    ).toBe("image/gif");
    expect(
      detectImageType(new TextEncoder().encode("RIFF1234WEBPxxxx")),
    ).toBe("image/webp");
  });

  it("returns null for text disguised as an image", () => {
    expect(
      detectImageType(new TextEncoder().encode("not really an image")),
    ).toBeNull();
  });
});
