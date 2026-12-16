import { and, count, eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createComment } from "~/app/api/comments/create/route";
import { POST as deleteComment } from "~/app/api/comments/delete/route";
import { POST as createFollow } from "~/app/api/follow/create/route";
import { POST as createLike } from "~/app/api/like/create/route";
import { POST as markAllRead } from "~/app/api/notifications/mark-all-read/route";
import { POST as deletePost } from "~/app/api/posts/delete/route";
import { GET as getSavedPosts } from "~/app/api/posts/saved/route";
import { POST as savePost } from "~/app/api/posts/save/route";
import { GET as getTrending } from "~/app/api/posts/trending/route";
import { POST as unsavePost } from "~/app/api/posts/unsave/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { GET as getPosts } from "~/app/api/posts/get/route";
import { db } from "~/server/db";
import {
  comments,
  follows,
  likes,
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

type TestUser = {
  id: string;
  name: string;
  username: string;
  email: string;
};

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
  if (!user) throw new Error("Failed to create test user");
  return user;
}

beforeEach(async () => {
  userA = await createTestUser("author");
  userB = await createTestUser("viewer");
  sessionMock.getUserFromRequest.mockReset();
});

afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [userA.id, userB.id]));
});

describe("post routes", () => {
  it("allows an authenticated user to create a post and only the author to delete it", async () => {
    asUser(userA);
    const createRes = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Integration test post",
        image: null,
      }),
    );
    expect(createRes.status).toBe(200);
    const created = (await createRes.json()) as { post: { id: string } };

    asUser(userB);
    const forbidden = await deletePost(
      jsonRequest("/api/posts/delete", { postId: created.post.id }),
    );
    expect(forbidden.status).toBe(404);
    const stillThere = await db.query.posts.findFirst({
      where: eq(posts.id, created.post.id),
    });
    expect(stillThere).toBeDefined();

    asUser(userA);
    const deleted = await deletePost(
      jsonRequest("/api/posts/delete", { postId: created.post.id }),
    );
    expect(deleted.status).toBe(200);
    const softDeleted = await db.query.posts.findFirst({
      where: eq(posts.id, created.post.id),
    });
    expect(softDeleted?.deletedAt).toBeInstanceOf(Date);
  });

  it("paginates posts with cursor without returning everything at once", async () => {
    const base = Date.now() + 600_000;
    const createdIds: string[] = [];
    for (let i = 0; i < 3; i++) {
      const [row] = await db
        .insert(posts)
        .values({
          authorId: userA.id,
          content: `cursor post ${i}`,
          timestamp: new Date(base + i * 1000),
        })
        .returning({ id: posts.id });
      if (row) createdIds.push(row.id);
    }
    asUser(userA);
    const first = await getPosts(
      jsonRequest("/api/posts/get?limit=2"),
    );
    expect(first.status).toBe(200);
    const firstPage = (await first.json()) as {
      posts: { id: string }[];
      nextCursor: string | null;
    };
    expect(firstPage.posts).toHaveLength(2);
    expect(firstPage.posts.every((p) => createdIds.includes(p.id))).toBe(true);
    expect(firstPage.nextCursor).toBeTruthy();

    const second = await getPosts(
      jsonRequest(
        `/api/posts/get?limit=2&cursor=${encodeURIComponent(firstPage.nextCursor ?? "")}`,
      ),
    );
    const secondPage = (await second.json()) as {
      posts: { id: string }[];
    };
    expect(secondPage.posts.some((p) => createdIds.includes(p.id))).toBe(true);
  });
});

describe("like routes", () => {
  it("prevents duplicate likes and creates only one notification", async () => {
    const [post] = await db
      .insert(posts)
      .values({ authorId: userA.id, content: "like target" })
      .returning({ id: posts.id });
    if (!post) throw new Error("post not created");

    asUser(userB);
    const first = await createLike(
      jsonRequest("/api/like/create", { postId: post.id }),
    );
    expect(first.status).toBe(200);
    const second = await createLike(
      jsonRequest("/api/like/create", { postId: post.id }),
    );
    expect(second.status).toBe(200);
    expect(((await second.json()) as { duplicate?: boolean }).duplicate).toBe(
      true,
    );

    const [likeCount] = await db
      .select({ value: count() })
      .from(likes)
      .where(and(eq(likes.userId, userB.id), eq(likes.postId, post.id)));
    expect(likeCount?.value).toBe(1);

    const [notificationCount] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userA.id),
          eq(notifications.type, "LIKE"),
        ),
      );
    expect(notificationCount?.value).toBe(1);
  });
});

describe("follow routes", () => {
  it("creates the relationship once and rejects self-follows", async () => {
    asUser(userB);
    const created = await createFollow(
      jsonRequest("/api/follow/create", { followingId: userA.id }),
    );
    expect(created.status).toBe(201);

    const duplicate = await createFollow(
      jsonRequest("/api/follow/create", { followingId: userA.id }),
    );
    expect(duplicate.status).toBe(200);
    expect(
      ((await duplicate.json()) as { duplicate?: boolean }).duplicate,
    ).toBe(true);

    const self = await createFollow(
      jsonRequest("/api/follow/create", { followingId: userB.id }),
    );
    expect(self.status).toBe(400);

    const [followCount] = await db
      .select({ value: count() })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, userB.id),
          eq(follows.followingId, userA.id),
        ),
      );
    expect(followCount?.value).toBe(1);

    await expect(
      db
        .insert(follows)
        .values({ followerId: userA.id, followingId: userA.id }),
    ).rejects.toThrow();
  });
});

describe("comment routes", () => {
  it("rejects invalid comments and enforces deletion ownership", async () => {
    const [post] = await db
      .insert(posts)
      .values({ authorId: userA.id, content: "comment target" })
      .returning({ id: posts.id });
    if (!post) throw new Error("post not created");

    asUser(userB);
    const blank = await createComment(
      jsonRequest("/api/comments/create", { postId: post.id, content: "   " }),
    );
    expect(blank.status).toBe(400);

    const tooLong = await createComment(
      jsonRequest("/api/comments/create", {
        postId: post.id,
        content: "x".repeat(1001),
      }),
    );
    expect(tooLong.status).toBe(400);

    const valid = await createComment(
      jsonRequest("/api/comments/create", {
        postId: post.id,
        content: "  valid comment  ",
      }),
    );
    expect(valid.status).toBe(200);
    const comment = (await valid.json()) as {
      comment: { id: string; content: string };
    };
    expect(comment.comment.content).toBe("valid comment");

    asUser(userA);
    const notOwner = await deleteComment(
      jsonRequest("/api/comments/delete", {
        commentId: comment.comment.id,
      }),
    );
    expect(notOwner.status).toBe(404);

    asUser(userB);
    const ownerDelete = await deleteComment(
      jsonRequest("/api/comments/delete", {
        commentId: comment.comment.id,
      }),
    );
    expect(ownerDelete.status).toBe(200);
    const remaining = await db.query.comments.findFirst({
      where: eq(comments.id, comment.comment.id),
    });
    expect(remaining).toBeUndefined();
  });
});

describe("notification routes", () => {
  it("delivers notifications to the correct recipient and marks all as read", async () => {
    const [post] = await db
      .insert(posts)
      .values({ authorId: userA.id, content: "notification target" })
      .returning({ id: posts.id });
    if (!post) throw new Error("post not created");

    asUser(userB);
    await createFollow(
      jsonRequest("/api/follow/create", { followingId: userA.id }),
    );
    await createLike(
      jsonRequest("/api/like/create", { postId: post.id }),
    );
    await createComment(
      jsonRequest("/api/comments/create", {
        postId: post.id,
        content: "notification comment",
      }),
    );

    const recipientNotifications = await db.query.notifications.findMany({
      where: eq(notifications.userId, userA.id),
    });
    const types = recipientNotifications
      .map((n) => n.type)
      .filter((t) => t === "LIKE" || t === "FOLLOW" || t === "COMMENT");
    expect(types).toEqual(expect.arrayContaining(["LIKE", "FOLLOW", "COMMENT"]));
    expect(recipientNotifications.every((n) => n.isRead === false)).toBe(true);

    const wrongRecipient = await db.query.notifications.findMany({
      where: eq(notifications.userId, userB.id),
    });
    expect(wrongRecipient).toHaveLength(0);

    asUser(userA);
    const markAll = await markAllRead(jsonRequest("/api/notifications/mark-all-read", {}));
    expect(markAll.status).toBe(200);
    const unreadLeft = await db.query.notifications.findMany({
      where: and(
        eq(notifications.userId, userA.id),
        eq(notifications.isRead, false),
      ),
    });
    expect(unreadLeft).toHaveLength(0);
  });
});

describe("feed feature routes", () => {
  it("supports following tab, interest-based ranking, saved posts and trending hashtags", async () => {
    asUser(userB);
    const createdRes = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Travel idea #Travel #food",
        image: null,
      }),
    );
    expect(createdRes.status).toBe(200);
    const created = (await createdRes.json()) as {
      post: { id: string; hashtags: string[] };
    };
    expect(created.post.hashtags).toEqual(["travel", "food"]);

    const secondRes = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Second travel post #travel",
        image: null,
      }),
    );
    expect(secondRes.status).toBe(200);

    asUser(userA);
    await createFollow(
      jsonRequest("/api/follow/create", { followingId: userB.id }),
    );

    const followingRes = await getPosts(
      jsonRequest("/api/posts/get?tab=following&limit=10"),
    );
    const following = (await followingRes.json()) as {
      posts: { id: string; authorId: string }[];
    };
    expect(following.posts.length).toBeGreaterThan(0);
    expect(following.posts.every((p) => p.authorId === userB.id)).toBe(true);

    const forYouRes = await getPosts(
      jsonRequest("/api/posts/get?tab=for-you&limit=1"),
    );
    const forYou = (await forYouRes.json()) as {
      posts: { id: string; suggested?: boolean }[];
      nextCursor: string | null;
    };
    expect(forYou.posts[0]?.id).toBe(created.post.id);
    expect(forYou.posts[0]?.suggested).toBe(true);
    expect(forYou.nextCursor).toBeTruthy();

    const saveRes = await savePost(
      jsonRequest("/api/posts/save", { postId: created.post.id }),
    );
    expect(saveRes.status).toBe(200);
    const savedRes = await getSavedPosts(
      jsonRequest("/api/posts/saved?limit=10"),
    );
    const saved = (await savedRes.json()) as {
      posts: { id: string; saved?: boolean }[];
    };
    expect(saved.posts).toHaveLength(1);
    expect(saved.posts[0]).toMatchObject({
      id: created.post.id,
      saved: true,
    });

    const unsaveRes = await unsavePost(
      jsonRequest("/api/posts/unsave", { postId: created.post.id }),
    );
    expect(unsaveRes.status).toBe(200);
    const afterUnsaveRes = await getSavedPosts(
      jsonRequest("/api/posts/saved?limit=10"),
    );
    expect(((await afterUnsaveRes.json()) as { posts: unknown[] }).posts).toHaveLength(0);

    const trendingRes = await getTrending(
      jsonRequest("/api/posts/trending?limit=8"),
    );
    const trending = (await trendingRes.json()) as {
      topics: { tag: string; count: number }[];
    };
    expect(trending.topics.some((topic) => topic.tag === "travel")).toBe(true);
  });
});
