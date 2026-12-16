import { describe, expect, it } from "vitest";
import {
  isAllowedMediaUrl,
  postCreateSchema,
  userUpdateSchema,
} from "~/lib/validation";

describe("request validation", () => {
  it("only allows media URLs from trusted hosts", () => {
    expect(
      isAllowedMediaUrl("https://abc.public.blob.vercel-storage.com/a.png"),
    ).toBe(true);
    expect(isAllowedMediaUrl("https://example.com/tracker.png")).toBe(false);
    expect(isAllowedMediaUrl("http://abc.public.blob.vercel-storage.com/a.png")).toBe(
      false,
    );
    expect(isAllowedMediaUrl("javascript:alert(1)")).toBe(false);
  });

  it("rejects oversized bios and arbitrary avatars", () => {
    expect(
      userUpdateSchema.safeParse({ bio: "x".repeat(501) }).success,
    ).toBe(false);
    expect(
      userUpdateSchema.safeParse({ avatar: "https://evil.example/x.png" })
        .success,
    ).toBe(false);
    expect(
      userUpdateSchema.safeParse({
        avatar: "https://x.public.blob.vercel-storage.com/avatar.png",
      }).success,
    ).toBe(true);
  });

  it("validates post media limits and scheduling", () => {
    expect(postCreateSchema.safeParse({ bodyText: "  " }).success).toBe(false);
    expect(
      postCreateSchema.safeParse({
        bodyText: "hello",
        mediaUrls: Array<string>(5).fill(
          "https://x.public.blob.vercel-storage.com/a.png",
        ),
      }).success,
    ).toBe(false);
    expect(
      postCreateSchema.safeParse({
        bodyText: "later",
        status: "scheduled",
        scheduledAt: new Date(Date.now() - 1000).toISOString(),
      }).success,
    ).toBe(false);
    expect(
      postCreateSchema.safeParse({
        bodyText: "later",
        status: "scheduled",
        scheduledAt: new Date(Date.now() + 60000).toISOString(),
      }).success,
    ).toBe(true);
  });
});
