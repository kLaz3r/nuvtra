import { sql } from "drizzle-orm";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";

export async function notifyMentions({
  usernames,
  actorId,
  actorUsername,
  postId,
  context,
  excludeIds = [],
}: {
  usernames: string[];
  actorId: string;
  actorUsername: string;
  postId?: string;
  context: string;
  excludeIds?: string[];
}) {
  const unique = [...new Set(usernames.map((u) => u.toLowerCase()))].filter(
    Boolean,
  );
  if (unique.length === 0) return;

  const mentioned = await db
    .select({ id: users.id })
    .from(users)
    .where(
      sql`lower(${users.username}) IN (SELECT jsonb_array_elements_text(${JSON.stringify(unique)}::jsonb))`,
    );

  const excluded = new Set([actorId, ...excludeIds]);
  await Promise.all(
    mentioned
      .filter((user) => !excluded.has(user.id))
      .map((user) =>
        createNotification({
          type: "MENTION",
          userId: user.id,
          createdById: actorId,
          message: `${actorUsername} te-a menționat ${context}`,
          postId,
        }),
      ),
  );
}
