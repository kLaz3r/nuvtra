import { and, eq, lte } from "drizzle-orm";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";

export async function publishDueScheduledPosts() {
  const now = new Date();
  const due = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.status, "scheduled"), lte(posts.scheduledAt, now)))
    .limit(1);
  if (due.length === 0) return 0;

  const updated = await db
    .update(posts)
    .set({ status: "published", scheduledAt: null })
    .where(and(eq(posts.status, "scheduled"), lte(posts.scheduledAt, now)))
    .returning({ id: posts.id });
  return updated.length;
}
