import { and, count, eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createCollection, GET as getCollections } from "~/app/api/collections/route";
import { POST as addToCollection } from "~/app/api/collections/add/route";
import { POST as deleteCollection } from "~/app/api/collections/delete/route";
import { GET as getCollectionPosts } from "~/app/api/collections/posts/route";
import { POST as removeFromCollection } from "~/app/api/collections/remove/route";
import { POST as createFollow } from "~/app/api/follow/create/route";
import { GET as getFollowSuggestions } from "~/app/api/follow/suggestions/route";
import { GET as getConversations } from "~/app/api/messages/conversations/route";
import { GET as getMessages } from "~/app/api/messages/get/route";
import { POST as sendMessage } from "~/app/api/messages/send/route";
import { POST as createPost } from "~/app/api/posts/create/route";
import { GET as searchUsers } from "~/app/api/search/users/route";
import { POST as createStory, GET as getStories } from "~/app/api/stories/route";
import { POST as deleteStory } from "~/app/api/stories/delete/route";
import { db } from "~/server/db";
import { notifications, users } from "~/server/db/schema";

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
  if (!user) throw new Error("Failed to create user");
  return user;
}

beforeEach(async () => {
  userA = await createTestUser("soca");
  userB = await createTestUser("socb");
  sessionMock.getUserFromRequest.mockReset();
});

afterEach(async () => {
  await db.delete(users).where(inArray(users.id, [userA.id, userB.id]));
});

describe("mentions and verification", () => {
  it("stores mentions and notifies mentioned users", async () => {
    asUser(userB);
    const res = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: `Hello @${userA.username} #hello`,
        image: null,
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      post: { id: string; mentions: string[] };
    };
    expect(data.post.mentions).toContain(userA.username.toLowerCase());

    const [mentionCount] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userA.id),
          eq(notifications.type, "MENTION"),
        ),
      );
    expect(mentionCount?.value).toBe(1);
  });

  it("returns verification state in user search", async () => {
    await db
      .update(users)
      .set({ verified: true })
      .where(eq(users.id, userA.id));
    asUser(userB);
    const res = await searchUsers(
      jsonRequest(
        `/api/search/users?searchQuery=${encodeURIComponent(userA.username)}`,
      ),
    );
    const data = (await res.json()) as {
      users: { id: string; verified: boolean }[];
    };
    expect(data.users.find((u) => u.id === userA.id)?.verified).toBe(true);
  });
});

describe("direct messages", () => {
  it("sends messages, tracks unread counts and marks threads read", async () => {
    asUser(userA);
    const send = await sendMessage(
      jsonRequest("/api/messages/send", {
        recipientId: userB.id,
        content: "Hello B!",
      }),
    );
    expect(send.status).toBe(201);

    const selfSend = await sendMessage(
      jsonRequest("/api/messages/send", {
        recipientId: userA.id,
        content: "self",
      }),
    );
    expect(selfSend.status).toBe(400);

    asUser(userB);
    const conversationsRes = await getConversations(
      jsonRequest("/api/messages/conversations"),
    );
    const conversations = (await conversationsRes.json()) as {
      conversations: { userId: string; unread: number; lastMessage: string }[];
    };
    expect(conversations.conversations[0]).toMatchObject({
      userId: userA.id,
      unread: 1,
      lastMessage: "Hello B!",
    });

    const threadRes = await getMessages(
      jsonRequest(`/api/messages/get?userId=${userA.id}`),
    );
    const thread = (await threadRes.json()) as {
      messages: { content: string }[];
    };
    expect(thread.messages.map((m) => m.content)).toEqual(["Hello B!"]);

    const refreshedRes = await getConversations(
      jsonRequest("/api/messages/conversations"),
    );
    const refreshed = (await refreshedRes.json()) as {
      conversations: { unread: number }[];
    };
    expect(refreshed.conversations[0]?.unread).toBe(0);
  });
});

describe("stories", () => {
  it("creates stories that expire in 24h and enforces delete ownership", async () => {
    asUser(userA);
    const createRes = await createStory(
      jsonRequest("/api/stories", {
        imageUrl: "https://test.public.blob.vercel-storage.com/story.png",
        caption: "My story",
      }),
    );
    expect(createRes.status).toBe(201);
    const { story } = (await createRes.json()) as {
      story: { id: string; expiresAt: string };
    };
    const hours = (new Date(story.expiresAt).getTime() - Date.now()) / 3600000;
    expect(hours).toBeGreaterThan(23);
    expect(hours).toBeLessThan(25);

    asUser(userB);
    const listRes = await getStories(jsonRequest("/api/stories"));
    const list = (await listRes.json()) as { stories: { id: string }[] };
    expect(list.stories.some((s) => s.id === story.id)).toBe(true);
    const forbidden = await deleteStory(
      jsonRequest("/api/stories/delete", { storyId: story.id }),
    );
    expect(forbidden.status).toBe(404);

    asUser(userA);
    const deleted = await deleteStory(
      jsonRequest("/api/stories/delete", { storyId: story.id }),
    );
    expect(deleted.status).toBe(200);
  });
});

describe("collections and follow suggestions", () => {
  it("supports bookmarks collections and ownership checks", async () => {
    asUser(userB);
    const postRes = await createPost(
      jsonRequest("/api/posts/create", {
        bodyText: "Collection target",
        image: null,
      }),
    );
    expect(postRes.status).toBe(200);
    const post = (await postRes.json()) as { post: { id: string } };
    expect(post.post?.id).toBeTruthy();

    asUser(userA);
    const createRes = await createCollection(
      jsonRequest("/api/collections", { name: "Favorites" }),
    );
    expect(createRes.status).toBe(201);
    const { collection } = (await createRes.json()) as {
      collection: { id: string };
    };
    expect(collection?.id).toBeTruthy();
    const dup = await createCollection(
      jsonRequest("/api/collections", { name: "Favorites" }),
    );
    expect(dup.status).toBe(409);

    const add = await addToCollection(
      jsonRequest("/api/collections/add", {
        collectionId: collection.id,
        postId: post.post.id,
      }),
    );
    expect(add.status).toBe(200);

    const list = (await (
      await getCollections(jsonRequest("/api/collections"))
    ).json()) as { collections: { id: string; itemCount: number }[] };
    expect(list.collections[0]?.itemCount).toBe(1);

    const posts = (await (
      await getCollectionPosts(
        jsonRequest(`/api/collections/posts?collectionId=${collection.id}`),
      )
    ).json()) as { posts: { id: string }[] };
    expect(posts.posts[0]?.id).toBe(post.post.id);

    asUser(userB);
    const forbidden = await getCollectionPosts(
      jsonRequest(`/api/collections/posts?collectionId=${collection.id}`),
    );
    expect(forbidden.status).toBe(404);

    asUser(userA);
    await removeFromCollection(
      jsonRequest("/api/collections/remove", {
        collectionId: collection.id,
        postId: post.post.id,
      }),
    );
    const deleted = await deleteCollection(
      jsonRequest("/api/collections/delete", { collectionId: collection.id }),
    );
    expect(deleted.status).toBe(200);
  });

  it("suggests users to follow excluding self and already followed accounts", async () => {
    asUser(userA);
    const res = await getFollowSuggestions(
      jsonRequest("/api/follow/suggestions?limit=5"),
    );
    const data = (await res.json()) as {
      suggestions: { id: string }[];
    };
    expect(data.suggestions.some((s) => s.id === userB.id)).toBe(true);
    expect(data.suggestions.every((s) => s.id !== userA.id)).toBe(true);

    await createFollow(
      jsonRequest("/api/follow/create", { followingId: userB.id }),
    );
    const afterRes = await getFollowSuggestions(
      jsonRequest("/api/follow/suggestions?limit=5"),
    );
    const after = (await afterRes.json()) as {
      suggestions: { id: string }[];
    };
    expect(after.suggestions.some((s) => s.id === userB.id)).toBe(false);
  });
});
