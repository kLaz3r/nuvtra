import { desc, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import {
  collections,
  comments,
  follows,
  likes,
  messages,
  posts,
  savedPosts,
  stories,
  users,
} from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const user = await db.query.users.findFirst({
      where: eq(users.id, currentUser.id),
      columns: {
        id: true,
        name: true,
        username: true,
        nameChangedAt: true,
        email: true,
        bio: true,
        avatar: true,
        location: true,
        isPrivate: true,
        verified: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const [userPosts, userComments, userLikes, following, followers, saved, userCollections, userStories, userMessages] =
      await Promise.all([
        db.query.posts.findMany({
          where: eq(posts.authorId, currentUser.id),
          orderBy: desc(posts.timestamp),
        }),
        db.query.comments.findMany({
          where: eq(comments.authorId, currentUser.id),
          orderBy: desc(comments.timestamp),
        }),
        db.query.likes.findMany({
          where: eq(likes.userId, currentUser.id),
        }),
        db.query.follows.findMany({
          where: eq(follows.followerId, currentUser.id),
        }),
        db.query.follows.findMany({
          where: eq(follows.followingId, currentUser.id),
        }),
        db.query.savedPosts.findMany({
          where: eq(savedPosts.userId, currentUser.id),
          orderBy: desc(savedPosts.createdAt),
        }),
        db.query.collections.findMany({
          where: eq(collections.userId, currentUser.id),
        }),
        db.query.stories.findMany({
          where: eq(stories.authorId, currentUser.id),
          orderBy: desc(stories.createdAt),
        }),
        db.query.messages.findMany({
          where: or(
            eq(messages.senderId, currentUser.id),
            eq(messages.recipientId, currentUser.id),
          ),
          orderBy: desc(messages.createdAt),
        }),
      ]);
    const collectionIds = userCollections.map((collection) => collection.id);
    const collectionItems =
      collectionIds.length > 0
        ? await db.query.collectionPosts.findMany({
            where: (collectionPosts, { inArray }) =>
              inArray(collectionPosts.collectionId, collectionIds),
          })
        : [];

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      user,
      posts: userPosts,
      comments: userComments,
      likes: userLikes,
      following,
      followers,
      savedPosts: saved,
      collections: userCollections.map((collection) => ({
        ...collection,
        items: collectionItems.filter(
          (item) => item.collectionId === collection.id,
        ),
      })),
      stories: userStories,
      messages: userMessages,
    };
    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="nuvtra-export-${encodeURIComponent(
          user.username,
        )}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error exporting user data:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 },
    );
  }
}
