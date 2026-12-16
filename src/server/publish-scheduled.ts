import { and, eq, lte } from "drizzle-orm";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";

export async function publishDueScheduledPosts() {
  await db
    .update(posts)
    .set({ status: "published", scheduledAt: null })
    .where(
      and(
        eq(posts.status, "scheduled"),
        lte(posts.scheduledAt, new Date()),
      ),
    );
}
