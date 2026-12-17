import { and, count, eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getBlocks, POST as updateBlock } from "~/app/api/blocks/route";
import { POST as createComment } from "~/app/api/comments/create/route";
import { GET as getCommentsList } from "~/app/api/comments/get/route";
import { GET as getFollowSuggestions } from "~/app/api/follow/suggestions/route";
import { POST as createLike } from "~/app/api/like/create/route";
import { POST as deleteLike } from "~/app/api/like/delete/route";
import { POST as sendMessage } from "~/app/api/messages/send/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { POST as deletePost } from "~/app/api/posts/delete/route";
import { GET as getPostDetail } from "~/app/api/posts/get/[post-id]/route";
import { GET as getPosts } from "~/app/api/posts/get/route";
import { POST as createReport } from "~/app/api/reports/route";
import { POST as deleteAccount } from "~/app/api/users/delete/route";
import { POST as getUsers } from "~/app/api/users/get/route";
import { POST as updateUser } from "~/app/api/users/update/route";
import { db } from "~/server/db";
import {
  blocks,
  comments,
  notifications,
  posts,
  users,
} from "~/server/db/schema";

const sessionMock = vi.hoisted(() => ({
  getUserFromRequest: vi.fn(),
}));

vi.mock("~/server/session", () => ({
  getUserFromRequest: sessionMock.getUserFromRequest,
}));

type TestUser = { id: string; name: string; username: string; email: string };
let userA: TestUser;
let userB: TestUser;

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
async function createTestUser(prefix: string): Promise<TestUser> {
  const suffix = crypto.randomUUID().slice(0, 8);
  const [user] = await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      name: `${prefix} User`,
      username: `${prefix}_${suffix}`,
      email: `${prefix}_${suffix}@example.com`,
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
  userA = await createTestUser("safa");
  userB = await createTestUser("safb");
  sessionMock.getUserFromRequest.mockReset();
});
afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [userA.id, userB.id]));
});

describe("safety and moderation", () => {
  it("stores reports once and prevents self-blocks", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Report target" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    const selfPostReport = await createReport(
      jsonRequest("/api/reports", {
        targetType: "POST",
        targetId: post.post.id,
        reason: "spam",
      }),
    );
    expect(selfPostReport.status).toBe(400);
    const selfUserReport = await createReport(
      jsonRequest("/api/reports", {
        targetType: "USER",
        targetId: userA.id,
        reason: "self",
      }),
    );
    expect(selfUserReport.status).toBe(400);

    asUser(userB);
    const report = await createReport(
      jsonRequest("/api/reports", {
        targetType: "POST",
        targetId: post.post.id,
        reason: "spam",
      }),
    );
    expect(report.status).toBe(201);
    const duplicate = await createReport(
      jsonRequest("/api/reports", {
        targetType: "POST",
        targetId: post.post.id,
        reason: "spam",
      }),
    );
    expect(duplicate.status).toBe(409);
    const selfBlock = await updateBlock(
      jsonRequest("/api/blocks", { userId: userB.id, blocked: true }),
    );
    expect(selfBlock.status).toBe(400);
    await expect(
      db
        .insert(blocks)
        .values({ blockerId: userA.id, blockedId: userA.id }),
    ).rejects.toThrow();
  });

  it("hides blocked accounts from feed, suggestions and messages", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Blocked author post" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    asUser(userB);
    const blockRes = await updateBlock(
      jsonRequest("/api/blocks", { userId: userA.id, blocked: true }),
    );
    expect(blockRes.status).toBe(200);

    const feedRes = await getPosts(
      jsonRequest("/api/posts/get?tab=for-you&limit=30"),
    );
    const feed = (await feedRes.json()) as { posts: { id: string }[] };
    expect(feed.posts.some((p) => p.id === post.post.id)).toBe(false);

    const suggestionsRes = await getFollowSuggestions(
      jsonRequest("/api/follow/suggestions?limit=20"),
    );
    const suggestions = (await suggestionsRes.json()) as {
      suggestions: { id: string }[];
    };
    expect(suggestions.suggestions.some((s) => s.id === userA.id)).toBe(false);

    const messageRes = await sendMessage(
      jsonRequest("/api/messages/send", {
        recipientId: userA.id,
        content: "hello",
      }),
    );
    expect(messageRes.status).toBe(403);

    const listRes = await getBlocks(jsonRequest("/api/blocks"));
    const list = (await listRes.json()) as { blocks: unknown[] };
    expect(list.blocks).toHaveLength(1);
  });

  it("removes notifications on unlike so re-liking notifies again", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Like lifecycle" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    asUser(userB);
    await createLike(jsonRequest("/api/like/create", { postId: post.post.id }));
    await deleteLike(
      jsonRequest("/api/like/delete", { postId: post.post.id }),
    );
    const [afterUnlike] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userA.id),
          eq(notifications.type, "LIKE"),
        ),
      );
    expect(afterUnlike?.value).toBe(0);

    await createLike(jsonRequest("/api/like/create", { postId: post.post.id }));
    const [afterRelike] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userA.id),
          eq(notifications.type, "LIKE"),
        ),
      );
    expect(afterRelike?.value).toBe(1);
  });

  it("filters moderated content and soft-deletes posts", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Moderated post" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    asUser(userB);
    const commentRes = await createComment(
      jsonRequest("/api/comments/create", {
        postId: post.post.id,
        content: "Visible comment",
      }),
    );
    const comment = (await commentRes.json()) as {
      comment: { id: string };
    };

    await db
      .update(comments)
      .set({ moderationStatus: "hidden" })
      .where(eq(comments.id, comment.comment.id));
    const commentsRes = await getCommentsList(
      jsonRequest(`/api/comments/get?postId=${post.post.id}`),
    );
    const commentsData = (await commentsRes.json()) as {
      comments: { id: string }[];
    };
    expect(commentsData.comments.some((c) => c.id === comment.comment.id)).toBe(
      false,
    );

    await db
      .update(posts)
      .set({ moderationStatus: "hidden" })
      .where(eq(posts.id, post.post.id));
    const detail = await getPostDetail(
      jsonRequest(`/api/posts/get/${post.post.id}`),
      { params: Promise.resolve({ "post-id": post.post.id }) },
    );
    expect(detail.status).toBe(404);

    await db
      .update(posts)
      .set({ moderationStatus: "visible" })
      .where(eq(posts.id, post.post.id));
    asUser(userA);
    const deleteRes = await deletePost(
      jsonRequest("/api/posts/delete", { postId: post.post.id }),
    );
    expect(deleteRes.status).toBe(200);
    const row = await db.query.posts.findFirst({
      where: eq(posts.id, post.post.id),
    });
    expect(row?.deletedAt).toBeInstanceOf(Date);
    const feedRes = await getPosts(
      jsonRequest("/api/posts/get?tab=for-you&limit=30"),
    );
    const feed = (await feedRes.json()) as { posts: { id: string }[] };
    expect(feed.posts.some((p) => p.id === post.post.id)).toBe(false);
  });

  it("enforces DB content constraints and soft-deletes accounts", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Constraint post" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };
    await expect(
      db.insert(comments).values({
        postId: post.post.id,
        authorId: userA.id,
        content: "x".repeat(1001),
      }),
    ).rejects.toThrow();

    asUser(userA);
    const updateRes = await updateUser(
      jsonRequest("/api/users/update", {
        username: userA.username,
        email: userA.email,
        isPrivate: true,
      }),
    );
    expect(updateRes.status).toBe(200);
    asUser(userB);
    const fetched = await getUsers(
      jsonRequest("/api/users/get", { userId: userA.id }),
    );
    const userData = (await fetched.json()) as { isPrivate: boolean };
    expect(userData.isPrivate).toBe(true);

    asUser(userA);
    const deleteRes = await deleteAccount(
      jsonRequest("/api/users/delete", {}),
    );
    expect(deleteRes.status).toBe(200);
    const row = await db.query.users.findFirst({
      where: eq(users.id, userA.id),
    });
    expect(row?.deletedAt).toBeInstanceOf(Date);
  });
});
