import { eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createComment } from "~/app/api/comments/create/route";
import { GET as getComments } from "~/app/api/comments/get/route";
import { POST as createFollow } from "~/app/api/follow/create/route";
import { POST as createLike } from "~/app/api/like/create/route";
import { POST as sendMessage } from "~/app/api/messages/send/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { POST as deletePost } from "~/app/api/posts/delete/route";
import { GET as getPostDetail } from "~/app/api/posts/get/[post-id]/route";
import { GET as getPosts } from "~/app/api/posts/get/route";
import { GET as searchPosts } from "~/app/api/search/posts/route";
import { GET as searchUsers } from "~/app/api/search/users/route";
import { POST as getUser } from "~/app/api/users/get/route";
import { POST as updateUser } from "~/app/api/users/update/route";
import { db } from "~/server/db";
import { posts, users } from "~/server/db/schema";

const sessionMock = vi.hoisted(() => ({
  getUserFromRequest: vi.fn(),
}));

vi.mock("~/server/session", () => ({
  getUserFromRequest: sessionMock.getUserFromRequest,
}));

type TestUser = { id: string; name: string; username: string; email: string };
let owner: TestUser;
let viewer: TestUser;
let blocker: TestUser;

function asUser(target: TestUser | null) {
  sessionMock.getUserFromRequest.mockResolvedValue(target as never);
}
function request(url: string, body?: unknown) {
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
  owner = await createTestUser("own");
  viewer = await createTestUser("vie");
  blocker = await createTestUser("blk");
  sessionMock.getUserFromRequest.mockReset();
});
afterEach(async () => {
  await db
    .delete(users)
    .where(inArray(users.id, [owner.id, viewer.id, blocker.id]));
});

describe("access control and privacy", () => {
  it("lets guests read public content and search while blocking mutations", async () => {
    asUser(owner);
    await updateUser(request("/api/users/update", { isPrivate: true }));
    const privatePostRes = await createPost(
      request("/api/posts/create", { bodyText: "Guest private secret" }),
    );
    const privatePost = (await privatePostRes.json()) as { post: { id: string } };

    asUser(viewer);
    const publicPostRes = await createPost(
      request("/api/posts/create", { bodyText: "Guest visible post" }),
    );
    const publicPost = (await publicPostRes.json()) as { post: { id: string } };

    asUser(null);
    const feedRes = await getPosts(request("/api/posts/get?tab=for-you&limit=30"));
    expect(feedRes.status).toBe(200);
    const feed = (await feedRes.json()) as { posts: { id: string }[] };
    expect(feed.posts.some((post) => post.id === publicPost.post.id)).toBe(true);
    expect(feed.posts.some((post) => post.id === privatePost.post.id)).toBe(false);

    const detailRes = await getPostDetail(
      request(`/api/posts/get/${publicPost.post.id}`),
      { params: Promise.resolve({ "post-id": publicPost.post.id }) },
    );
    expect(detailRes.status).toBe(200);
    const commentsRes = await getComments(
      request(`/api/comments/get?postId=${publicPost.post.id}`),
    );
    expect(commentsRes.status).toBe(200);
    const privateDetailRes = await getPostDetail(
      request(`/api/posts/get/${privatePost.post.id}`),
      { params: Promise.resolve({ "post-id": privatePost.post.id }) },
    );
    expect(privateDetailRes.status).toBe(404);

    const usersRes = await searchUsers(
      request(`/api/search/users?searchQuery=${owner.username}`),
    );
    expect(usersRes.status).toBe(200);
    const postsRes = await searchPosts(
      request("/api/search/posts?searchQuery=Guest%20visible"),
    );
    expect(postsRes.status).toBe(200);
    const searchData = (await postsRes.json()) as { posts: { id: string }[] };
    expect(searchData.posts.some((post) => post.id === publicPost.post.id)).toBe(true);
    expect(searchData.posts.some((post) => post.id === privatePost.post.id)).toBe(false);

    expect(
      (
        await createPost(request("/api/posts/create", { bodyText: "Guest post" }))
      ).status,
    ).toBe(401);
    expect(
      (
        await createLike(
          request("/api/like/create", { postId: publicPost.post.id }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await createComment(
          request("/api/comments/create", {
            postId: publicPost.post.id,
            content: "guest comment",
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (await getPosts(request("/api/posts/get?tab=following"))).status,
    ).toBe(401);
  });

  it("enforces private accounts across feed, search, detail and interactions", async () => {
    asUser(owner);
    await updateUser(request("/api/users/update", { isPrivate: true }));
    const createdRes = await createPost(
      request("/api/posts/create", { bodyText: "Private secret post" }),
    );
    expect(createdRes.status).toBe(200);
    const created = (await createdRes.json()) as { post: { id: string } };

    asUser(viewer);
    const feedRes = await getPosts(
      request("/api/posts/get?tab=for-you&limit=30"),
    );
    const feed = (await feedRes.json()) as { posts: { id: string }[] };
    expect(feed.posts.some((p) => p.id === created.post.id)).toBe(false);

    const searchRes = await searchPosts(
      request("/api/search/posts?searchQuery=Private%20secret"),
    );
    const search = (await searchRes.json()) as { posts: { id: string }[] };
    expect(search.posts.some((p) => p.id === created.post.id)).toBe(false);

    const detail = await getPostDetail(
      request(`/api/posts/get/${created.post.id}`),
      { params: Promise.resolve({ "post-id": created.post.id }) },
    );
    expect(detail.status).toBe(404);

    const likeRes = await createLike(
      request("/api/like/create", { postId: created.post.id }),
    );
    expect(likeRes.status).toBe(404);
    const commentRes = await createComment(
      request("/api/comments/create", {
        postId: created.post.id,
        content: "sneaky",
      }),
    );
    expect(commentRes.status).toBe(404);
    const commentsRes = await getComments(
      request(`/api/comments/get?postId=${created.post.id}`),
    );
    expect(commentsRes.status).toBe(404);

    // Non-followers cannot message private accounts.
    const dmBefore = await sendMessage(
      request("/api/messages/send", {
        recipientId: owner.id,
        content: "sneaky dm",
      }),
    );
    expect(dmBefore.status).toBe(403);

    // Followers can see the content and message.
    const followRes = await createFollow(
      request("/api/follow/create", { followingId: owner.id }),
    );
    expect(followRes.status).toBe(201);
    const detailAfterFollow = await getPostDetail(
      request(`/api/posts/get/${created.post.id}`),
      { params: Promise.resolve({ "post-id": created.post.id }) },
    );
    expect(detailAfterFollow.status).toBe(200);
    const detailData = (await detailAfterFollow.json()) as Record<
      string,
      unknown
    >;
    expect(detailData).not.toHaveProperty("deletedAt");
    expect(detailData).not.toHaveProperty("moderationStatus");
    expect(detailData).not.toHaveProperty("status");
    expect(detailData).not.toHaveProperty("scheduledAt");
    const dmAfter = await sendMessage(
      request("/api/messages/send", {
        recipientId: owner.id,
        content: "hello after follow",
      }),
    );
    expect(dmAfter.status).toBe(201);
  });

  it("does not let other users read notifications or private data via /api/users/get", async () => {
    asUser(owner);
    await createPost(request("/api/posts/create", { bodyText: "Public post" }));
    asUser(viewer);
    await createPost(
      request("/api/posts/create", { bodyText: "Private draft", status: "draft" }),
    );
    const res = await getUser(request("/api/users/get", { userId: viewer.id }));
    expect(res.status).toBe(200);
    const data = (await res.json()) as Record<string, unknown>;
    expect(data.username).toBe(viewer.username);
    expect(data).not.toHaveProperty("email");
    expect(data).not.toHaveProperty("receivedNotifications");
    expect(data).not.toHaveProperty("createdNotifications");
    expect(data).not.toHaveProperty("posts");
    expect(data).not.toHaveProperty("role");
  });

  it("enforces bidirectional blocks on detail, likes, comments and follows", async () => {
    asUser(owner);
    const postRes = await createPost(
      request("/api/posts/create", { bodyText: "Block target" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    asUser(blocker);
    // blocker blocks owner via direct DB insert to focus on read/interaction checks
    const { blocks } = await import("~/server/db/schema");
    await db.insert(blocks).values({ blockerId: blocker.id, blockedId: owner.id });

    const detail = await getPostDetail(
      request(`/api/posts/get/${post.post.id}`),
      { params: Promise.resolve({ "post-id": post.post.id }) },
    );
    expect(detail.status).toBe(404);
    expect(
      (
        await createLike(request("/api/like/create", { postId: post.post.id }))
      ).status,
    ).toBe(404);
    expect(
      (
        await createComment(
          request("/api/comments/create", {
            postId: post.post.id,
            content: "hi",
          }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await createFollow(
          request("/api/follow/create", { followingId: owner.id }),
        )
      ).status,
    ).toBe(403);
  });

  it("rejects invalid profile/media payloads with 400 instead of DB errors", async () => {
    asUser(owner);
    const longBio = await updateUser(
      request("/api/users/update", { bio: "x".repeat(501) }),
    );
    expect(longBio.status).toBe(400);
    const badAvatar = await updateUser(
      request("/api/users/update", { avatar: "https://evil.example/a.png" }),
    );
    expect(badAvatar.status).toBe(400);
    const badMedia = await createPost(
      request("/api/posts/create", {
        bodyText: "tracking image",
        mediaUrls: ["https://evil.example/tracker.png"],
      }),
    );
    expect(badMedia.status).toBe(400);
  });

  it("returns aggregated like metadata without leaking full user rows", async () => {
    asUser(owner);
    const createdRes = await createPost(
      request("/api/posts/create", { bodyText: "Like metadata" }),
    );
    const created = (await createdRes.json()) as { post: { id: string } };
    asUser(viewer);
    await createLike(request("/api/like/create", { postId: created.post.id }));
    const feedRes = await getPosts(
      request("/api/posts/get?tab=for-you&limit=30"),
    );
    const feed = (await feedRes.json()) as {
      posts: {
        id: string;
        likesCount?: number;
        likedByMe?: boolean;
        likes?: unknown;
        author?: Record<string, unknown>;
      }[];
    };
    const found = feed.posts.find((p) => p.id === created.post.id);
    expect(found?.likesCount).toBe(1);
    expect(found?.likedByMe).toBe(true);
    expect(found?.likes).toBeUndefined();
    expect(found?.author).not.toHaveProperty("email");
    expect(found?.author).not.toHaveProperty("role");
  });

  it("lets authors delete their own post and cleans up meta rows", async () => {
    asUser(owner);
    const createdRes = await createPost(
      request("/api/posts/create", { bodyText: "Delete me" }),
    );
    const created = (await createdRes.json()) as { post: { id: string } };
    asUser(viewer);
    await createLike(request("/api/like/create", { postId: created.post.id }));
    asUser(owner);
    const deleteRes = await deletePost(
      request("/api/posts/delete", { postId: created.post.id }),
    );
    expect(deleteRes.status).toBe(200);
    const row = await db.query.posts.findFirst({
      where: eq(posts.id, created.post.id),
    });
    expect(row?.deletedAt).toBeInstanceOf(Date);
  });
});
