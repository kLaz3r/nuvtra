import { and, eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getOverview } from "~/app/api/admin/overview/route";
import { POST as moderateContent } from "~/app/api/admin/moderate/route";
import { POST as updateReport } from "~/app/api/admin/reports/update/route";
import { POST as updateUser } from "~/app/api/admin/users/update/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { POST as createReport } from "~/app/api/reports/route";
import { db } from "~/server/db";
import { comments, posts, reports, users } from "~/server/db/schema";

const sessionMock = vi.hoisted(() => ({
  getUserFromRequest: vi.fn(),
}));

vi.mock("~/server/session", () => ({
  getUserFromRequest: sessionMock.getUserFromRequest,
}));

type TestUser = { id: string; name: string; username: string; email: string };
let admin: TestUser;
let regular: TestUser;

function asUser(user: TestUser | null) {
  sessionMock.getUserFromRequest.mockResolvedValue(user as never);
}
function jsonRequest(url: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function createTestUser(
  prefix: string,
  role: "user" | "admin" = "user",
): Promise<TestUser> {
  const suffix = crypto.randomUUID().slice(0, 8);
  const [user] = await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      name: `${prefix} User`,
      username: `${prefix}_${suffix}`,
      email: `${prefix}_${suffix}@example.com`,
      role,
    })
    .returning({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
    });
  if (!user) throw new Error("Failed to create user");
  return user;
}

beforeEach(async () => {
  admin = await createTestUser("admin", "admin");
  regular = await createTestUser("regular", "user");
  sessionMock.getUserFromRequest.mockReset();
});
afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [admin.id, regular.id]));
});

describe("admin dashboard APIs", () => {
  it("rejects non-admin access", async () => {
    asUser(regular);
    const res = await getOverview(jsonRequest("/api/admin/overview"));
    expect(res.status).toBe(403);
    const moderate = await moderateContent(
      jsonRequest("/api/admin/moderate", {
        targetType: "POST",
        targetId: crypto.randomUUID(),
        moderationStatus: "hidden",
      }),
    );
    expect(moderate.status).toBe(403);
  });

  it("returns stats, reports and users to admins", async () => {
    asUser(admin);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Reported content" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };
    asUser(regular);
    const reportRes = await createReport(
      jsonRequest("/api/reports", {
        targetType: "POST",
        targetId: post.post.id,
        reason: "harassment",
      }),
    );
    expect(reportRes.status).toBe(201);

    asUser(admin);
    const res = await getOverview(jsonRequest("/api/admin/overview"));
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      stats: { users: number; openReports: number };
      reports: { targetPreview?: string; reason: string }[];
      users: { id: string; role: string }[];
    };
    expect(data.stats.users).toBeGreaterThanOrEqual(2);
    expect(data.stats.openReports).toBeGreaterThanOrEqual(1);
    expect(data.reports.some((r) => r.reason === "harassment")).toBe(true);
    expect(data.users.find((u) => u.id === admin.id)?.role).toBe("admin");
  });

  it("moderates posts/comments and updates report statuses", async () => {
    asUser(admin);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Moderate me" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };
    asUser(regular);
    const reportRes = await createReport(
      jsonRequest("/api/reports", {
        targetType: "POST",
        targetId: post.post.id,
        reason: "spam",
      }),
    );
    const report = (await reportRes.json()) as { report: { id: string } };
    const [comment] = await db
      .insert(comments)
      .values({
        postId: post.post.id,
        authorId: admin.id,
        content: "Comment to moderate",
      })
      .returning({ id: comments.id });
    if (!comment) throw new Error("comment not created");

    asUser(admin);
    const hidePost = await moderateContent(
      jsonRequest("/api/admin/moderate", {
        targetType: "POST",
        targetId: post.post.id,
        moderationStatus: "hidden",
      }),
    );
    expect(hidePost.status).toBe(200);
    const postRow = await db.query.posts.findFirst({
      where: eq(posts.id, post.post.id),
    });
    expect(postRow?.moderationStatus).toBe("hidden");

    const hideComment = await moderateContent(
      jsonRequest("/api/admin/moderate", {
        targetType: "COMMENT",
        targetId: comment.id,
        moderationStatus: "removed",
      }),
    );
    expect(hideComment.status).toBe(200);
    const commentRow = await db.query.comments.findFirst({
      where: eq(comments.id, comment.id),
    });
    expect(commentRow?.moderationStatus).toBe("removed");

    const review = await updateReport(
      jsonRequest("/api/admin/reports/update", {
        reportId: report.report.id,
        status: "reviewed",
      }),
    );
    expect(review.status).toBe(200);
    const reportRow = await db.query.reports.findFirst({
      where: eq(reports.id, report.report.id),
    });
    expect(reportRow?.status).toBe("reviewed");
  });

  it("manages user verification, roles, soft deletion and restoration", async () => {
    asUser(admin);
    const verifyRes = await updateUser(
      jsonRequest("/api/admin/users/update", {
        userId: regular.id,
        verified: true,
      }),
    );
    expect(verifyRes.status).toBe(200);

    const deleteRes = await updateUser(
      jsonRequest("/api/admin/users/update", {
        userId: regular.id,
        delete: true,
      }),
    );
    expect(deleteRes.status).toBe(200);
    const deletedRow = await db.query.users.findFirst({
      where: eq(users.id, regular.id),
    });
    expect(deletedRow?.deletedAt).toBeInstanceOf(Date);
    expect(deletedRow?.verified).toBe(true);

    const restoreRes = await updateUser(
      jsonRequest("/api/admin/users/update", {
        userId: regular.id,
        restore: true,
      }),
    );
    expect(restoreRes.status).toBe(200);
    const restoredRow = await db.query.users.findFirst({
      where: and(
        eq(users.id, regular.id),
        inArray(users.id, [regular.id]),
      ),
    });
    expect(restoredRow?.deletedAt).toBeNull();

    const selfDemote = await updateUser(
      jsonRequest("/api/admin/users/update", {
        userId: admin.id,
        role: "user",
      }),
    );
    expect(selfDemote.status).toBe(400);

    const promote = await updateUser(
      jsonRequest("/api/admin/users/update", {
        userId: regular.id,
        role: "admin",
      }),
    );
    expect(promote.status).toBe(200);
    const promoted = await db.query.users.findFirst({
      where: eq(users.id, regular.id),
    });
    expect(promoted?.role).toBe("admin");
  });
});
