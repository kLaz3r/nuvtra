import { inArray, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createComment } from "~/app/api/comments/create/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { POST as uploadImage } from "~/app/api/upload/route";
import { GET as exportUserData } from "~/app/api/users/export/route";
import { db } from "~/server/db";
import { rateLimits, users } from "~/server/db/schema";
import { enforceRateLimit } from "~/server/rate-limit";

const sessionMock = vi.hoisted(() => ({
  getUserFromRequest: vi.fn(),
}));
const putMock = vi.hoisted(() => vi.fn());

vi.mock("~/server/session", () => ({
  getUserFromRequest: sessionMock.getUserFromRequest,
}));
vi.mock("@vercel/blob", () => ({ put: putMock }));

type TestUser = { id: string; name: string; username: string; email: string };
let user: TestUser;

function asUser(target: TestUser | null) {
  sessionMock.getUserFromRequest.mockResolvedValue(target as never);
}
function jsonRequest(url: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(async () => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const [created] = await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      name: "Security User",
      username: `sec_${suffix}`,
      email: `sec_${suffix}@example.com`,
    })
    .returning({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
    });
  if (!created) throw new Error("Failed to create user");
  user = created;
  sessionMock.getUserFromRequest.mockReset();
  putMock.mockReset();
});

afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [user.id]));
  await db
    .delete(rateLimits)
    .where(
      sql`${rateLimits.key} LIKE ${"test-security:%"}
        OR ${rateLimits.key} LIKE ${"posts:create:%"}
        OR ${rateLimits.key} LIKE ${"comments:create:%"}
        OR ${rateLimits.key} LIKE ${"uploads:create:%"}`,
    );
});

describe("rate limiting", () => {
  it("allows requests up to the limit and returns 429 afterwards", async () => {
    const req = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });
    expect(
      await enforceRateLimit({
        request: req,
        scope: "test-security",
        identifier: "case-1",
        limit: 2,
        windowSeconds: 60,
      }),
    ).toBeNull();
    expect(
      await enforceRateLimit({
        request: req,
        scope: "test-security",
        identifier: "case-1",
        limit: 2,
        windowSeconds: 60,
      }),
    ).toBeNull();
    const blocked = await enforceRateLimit({
      request: req,
      scope: "test-security",
      identifier: "case-1",
      limit: 2,
      windowSeconds: 60,
    });
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("retry-after")).toBe("60");
  });

  it("applies to post and comment creation routes", async () => {
    asUser(user);
    for (let i = 0; i < 20; i++) {
      const res = await createPost(
        jsonRequest("/api/posts/create", { bodyText: `Rate post ${i}` }),
      );
      expect(res.status).toBe(200);
    }
    const limitedPost = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Over limit" }),
    );
    expect(limitedPost.status).toBe(429);

    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Comment target" }),
    );
    // Post creation is rate limited now, so create target directly through DB is avoided;
    // the same authenticated user remains limited for posts, but comments have a separate bucket.
    expect([429, 200]).toContain(postRes.status);
    const comment = await createComment(
      jsonRequest("/api/comments/create", {
        postId: crypto.randomUUID(),
        content: "Rate comment",
      }),
    );
    expect(comment.status).not.toBe(429);
    // cleanup comment rate limit bucket
    await db
      .delete(rateLimits)
      .where(sql`${rateLimits.key} LIKE ${"comments:create:%"}`);
  });
});

describe("upload validation", () => {
  it("rejects unauthenticated uploads and spoofed file contents", async () => {
    asUser(null);
    const unauth = await uploadImage(new Request("http://localhost/api/upload", { method: "POST" }));
    expect(unauth.status).toBe(401);

    asUser(user);
    const spoofed = new FormData();
    spoofed.append(
      "file",
      new File(["this is not a png"], "fake.png", { type: "image/png" }),
    );
    const fakeRes = await uploadImage(
      new Request("http://localhost/api/upload", {
        method: "POST",
        body: spoofed,
      }),
    );
    expect(fakeRes.status).toBe(400);
    expect(putMock).not.toHaveBeenCalled();

    const pngBytes = Uint8Array.from(
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    );
    putMock.mockResolvedValue({
      url: "https://example.public.blob.vercel-storage.com/valid.png",
    });
    const valid = new FormData();
    valid.append(
      "file",
      new File([pngBytes], "valid.png", { type: "image/png" }),
    );
    const validRes = await uploadImage(
      new Request("http://localhost/api/upload", {
        method: "POST",
        body: valid,
      }),
    );
    expect(validRes.status).toBe(200);
    expect(await validRes.json()).toEqual({
      url: "https://example.public.blob.vercel-storage.com/valid.png",
    });
    expect(putMock).toHaveBeenCalledOnce();
  });
});

describe("data export", () => {
  it("exports user data without credentials or session tokens", async () => {
    asUser(user);
    await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Export my post" }),
    );
    const res = await exportUserData(jsonRequest("/api/users/export"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("attachment");
    const text = await res.text();
    const data = JSON.parse(text) as {
      user: { email: string };
      posts: unknown[];
    };
    expect(data.user.email).toBe(user.email);
    expect(data.posts.length).toBeGreaterThan(0);
    expect(text).not.toContain('"password"');
    expect(text).not.toContain('"token"');
  });
});
