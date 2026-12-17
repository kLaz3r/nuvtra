import { inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAnalytics } from "~/app/api/creator/analytics/route";
import { POST as createFollow } from "~/app/api/follow/create/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { GET as getPostDetail } from "~/app/api/posts/get/[post-id]/route";
import { GET as getPosts } from "~/app/api/posts/get/route";
import { POST as pinPost } from "~/app/api/posts/pin/route";
import { POST as publishPost } from "~/app/api/posts/publish/route";
import { GET as searchPosts } from "~/app/api/search/posts/route";
import { POST as trackPostView } from "~/app/api/posts/view/route";
import { POST as trackProfileView } from "~/app/api/profile/view/route";
import { POST as updateUser } from "~/app/api/users/update/route";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";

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
  userA = await createTestUser("crea");
  userB = await createTestUser("creb");
  sessionMock.getUserFromRequest.mockReset();
});
afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [userA.id, userB.id]));
});

describe("creator experience", () => {
  it("supports rich media posts and rejects more than 4 media items", async () => {
    asUser(userA);
    const res = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Rich post",
        mediaUrls: [
          "https://test.public.blob.vercel-storage.com/1.png",
          "https://test.public.blob.vercel-storage.com/2.png",
        ],
        image: null,
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      post: { mediaUrls: string[]; imageUrl: string | null };
    };
    expect(data.post.mediaUrls).toHaveLength(2);
    expect(data.post.imageUrl).toBe(
      "https://test.public.blob.vercel-storage.com/1.png",
    );

    const tooMany = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Too many",
        mediaUrls: Array<string>(5).fill(
          "https://test.public.blob.vercel-storage.com/a.png",
        ),
      }),
    );
    expect(tooMany.status).toBe(400);
  });

  it("keeps drafts hidden until published and enforces pin ownership + single pin", async () => {
    asUser(userA);
    const draftRes = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Draft secret",
        status: "draft",
      }),
    );
    const draft = (await draftRes.json()) as {
      post: { id: string; status: string };
    };
    expect(draft.post.status).toBe("draft");

    asUser(userB);
    const feedRes = await getPosts(
      jsonRequest("/api/posts/get?tab=for-you&limit=30"),
    );
    const feed = (await feedRes.json()) as { posts: { id: string }[] };
    expect(feed.posts.some((p) => p.id === draft.post.id)).toBe(false);

    const searchRes = await searchPosts(
      jsonRequest("/api/search/posts?searchQuery=Draft%20secret"),
    );
    const search = (await searchRes.json()) as { posts: { id: string }[] };
    expect(search.posts.some((p) => p.id === draft.post.id)).toBe(false);

    const detail = await getPostDetail(
      jsonRequest(`/api/posts/get/${draft.post.id}`),
      { params: Promise.resolve({ "post-id": draft.post.id }) },
    );
    expect(detail.status).toBe(404);

    asUser(userA);
    const publishRes = await publishPost(
      jsonRequest("/api/posts/publish", { postId: draft.post.id }),
    );
    expect(publishRes.status).toBe(200);
    expect(((await publishRes.json()) as { post: { status: string } }).post.status).toBe(
      "published",
    );

    const secondPostRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Second pinned candidate" }),
    );
    const secondPost = (await secondPostRes.json()) as { post: { id: string } };
    await pinPost(jsonRequest("/api/posts/pin", { postId: draft.post.id, pinned: true }));
    await pinPost(
      jsonRequest("/api/posts/pin", { postId: secondPost.post.id, pinned: true }),
    );
    asUser(userB);
    const feedAfter = await getPosts(
      jsonRequest("/api/posts/get?tab=for-you&limit=30"),
    );
    const after = (await feedAfter.json()) as {
      posts: { authored?: string; pinned: boolean; authorId: string }[];
    };
    const pinnedFromA = after.posts.filter(
      (p) => p.authorId === userA.id && p.pinned,
    );
    expect(pinnedFromA).toHaveLength(1);
    expect(pinnedFromA[0]?.authorId).toBe(userA.id);
    await expect(
      pinPost(
        jsonRequest("/api/posts/pin", {
          postId: secondPost.post.id,
          pinned: false,
        }),
      ),
    ).resolves.toMatchObject({ status: 404 });
  });

  it("tracks unique post/profile views and returns audience analytics", async () => {
    asUser(userA);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", { bodyText: "Analytics target" }),
    );
    const post = (await postRes.json()) as { post: { id: string } };

    asUser(userB);
    await trackPostView(jsonRequest("/api/posts/view", { postId: post.post.id }));
    await trackPostView(jsonRequest("/api/posts/view", { postId: post.post.id }));
    await trackProfileView(jsonRequest("/api/profile/view", { userId: userA.id }));

    asUser(userA);
    const selfView = await trackPostView(
      jsonRequest("/api/posts/view", { postId: post.post.id }),
    );
    expect(((await selfView.json()) as { tracked: boolean }).tracked).toBe(false);

    const analyticsRes = await getAnalytics(
      jsonRequest("/api/creator/analytics"),
    );
    expect(analyticsRes.status).toBe(200);
    const analytics = (await analyticsRes.json()) as {
      totals: { profileViews: number; totalViews: number };
      posts: { id: string; views: number }[];
      growth: unknown[];
    };
    expect(analytics.totals.profileViews).toBe(1);
    expect(analytics.totals.totalViews).toBe(1);
    expect(
      analytics.posts.find((item) => item.id === post.post.id)?.views,
    ).toBe(1);
    expect(analytics.growth).toHaveLength(14);
  });

  it("does not track profile views of private accounts from non-followers", async () => {
    asUser(userA);
    const privacyRes = await updateUser(
      jsonRequest("/api/users/update", { isPrivate: true }),
    );
    expect(privacyRes.status).toBe(200);

    asUser(userB);
    const hiddenView = await trackProfileView(
      jsonRequest("/api/profile/view", { userId: userA.id }),
    );
    expect(((await hiddenView.json()) as { tracked: boolean }).tracked).toBe(
      false,
    );

    const followRes = await createFollow(
      jsonRequest("/api/follow/create", { followingId: userA.id }),
    );
    expect(followRes.status).toBe(201);
    const visibleView = await trackProfileView(
      jsonRequest("/api/profile/view", { userId: userA.id }),
    );
    expect(((await visibleView.json()) as { tracked: boolean }).tracked).toBe(
      true,
    );

    asUser(userA);
    const analyticsRes = await getAnalytics(
      jsonRequest("/api/creator/analytics"),
    );
    const analytics = (await analyticsRes.json()) as {
      totals: { profileViews: number };
    };
    expect(analytics.totals.profileViews).toBe(1);
  });
});
