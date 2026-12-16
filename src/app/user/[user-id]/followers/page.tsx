import { eq } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CountryLabel } from "~/components/CountryLabel";
import { getDisplayName } from "~/lib/user";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";

export default async function FollowersPage({
  params,
}: {
  params: Promise<{ "user-id": string }>;
}) {
  const { "user-id": userId } = await params;

  // Fetch current user for context (e.g., page title)
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) {
    notFound();
  }

  // Fetch follow relationships where the current user is being followed
  const followerRelations = await db
    .select()
    .from(follows)
    .where(eq(follows.followingId, userId))
    .execute();

  // For each relation, fetch the full follower details
  const followerDetails = await Promise.all(
    followerRelations.map(async (relation) => {
      return await db.query.users.findFirst({
        where: eq(users.id, relation.followerId),
      });
    }),
  );
  const validFollowers = followerDetails.filter(Boolean);

  return (
    <main className="flex min-h-screen flex-col items-center p-4">
      <h1 className="mb-8 text-4xl font-bold">
        {getDisplayName(user.name, user.username)} Urmăritori
      </h1>
      {validFollowers.length === 0 ? (
        <p>Acest utilizator nu are urmăritori.</p>
      ) : (
        <div className="grid w-full max-w-[650px] grid-cols-1 gap-4 md:grid-cols-2">
          {validFollowers.map((follower) => (
            <Link
              key={follower!.id}
              href={`/user/${follower!.id}`}
              className="flex items-center gap-4 rounded-lg border border-primary/20 bg-background p-3 transition-colors hover:border-primary/50 hover:bg-primary/5"
            >
              <Image
                src={follower!.avatar ?? "/default-avatar.png"}
                alt={`${follower!.username}'s avatar`}
                width={60}
                height={60}
                className="rounded-full"
              />
              <div className="min-w-0">
                <h2 className="truncate text-xl font-medium">
                  {getDisplayName(follower!.name, follower!.username)}
                </h2>
                <p className="text-xs text-text-muted">
                  @{follower!.username}
                </p>
                {follower!.location && (
                  <p className="text-sm text-text-muted">
                    <CountryLabel location={follower!.location} />
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
