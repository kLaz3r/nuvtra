import { describe, expect, it } from "vitest";
import { MAX_IMAGE_SIZE, validateImageFile } from "~/lib/upload";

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
