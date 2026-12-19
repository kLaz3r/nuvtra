import { describe, expect, it } from "vitest";
import { toOwnPostDto } from "~/lib/post-mapper";
import { toSelfUser } from "~/server/users";

describe("response DTOs", () => {
  it("strips internal moderation and deletion fields from author posts", () => {
    const dto = toOwnPostDto({
      id: "post-1",
      content: "hello",
      imageUrl: null,
      mediaUrls: [],
      pinned: false,
      status: "published",
      scheduledAt: null,
      timestamp: new Date("2026-01-01T00:00:00.000Z"),
      hashtags: [],
      // Extra internal fields a database row might contain.
      ...({ moderationStatus: "hidden", deletedAt: new Date(), role: "admin" } as object),
    } as never);
    expect(dto).toEqual({
      id: "post-1",
      content: "hello",
      imageUrl: null,
      mediaUrls: [],
      pinned: false,
      status: "published",
      scheduledAt: null,
      timestamp: "2026-01-01T00:00:00.000Z",
      hashtags: [],
    });
    expect(dto).not.toHaveProperty("moderationStatus");
    expect(dto).not.toHaveProperty("deletedAt");
    expect(dto).not.toHaveProperty("role");
  });

  it("strips email, role and deletion state from self user DTOs", () => {
    const dto = toSelfUser({
      id: "u1",
      name: "Test",
      username: "test",
      avatar: null,
      bio: null,
      location: "RO",
      isPrivate: false,
      verified: false,
      nameChangedAt: null,
      ...({ email: "secret@nuvtra.local", role: "admin", deletedAt: new Date() } as object),
    } as never);
    expect(dto).not.toHaveProperty("email");
    expect(dto).not.toHaveProperty("role");
    expect(dto).not.toHaveProperty("deletedAt");
  });
});
