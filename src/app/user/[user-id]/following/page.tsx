import { eq } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CountryLabel } from "~/components/CountryLabel";
import { getDisplayName } from "~/lib/user";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";

export default async function FollowingPage({
  params,
}: {
  params: Promise<{ "user-id": string }>;
}) {
  const { "user-id": userId } = await params;

  // Fetch the current user's details for context (e.g. page title)
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) {
    notFound();
  }

  // Query to get all follow relationships where the current user is following others
  const followingRelations = await db
    .select()
    .from(follows)
    .where(eq(follows.followerId, userId))
    .execute();

  // Fetch full details for each followed user
  const followingDetails = await Promise.all(
    followingRelations.map(async (relation) => {
      return await db.query.users.findFirst({
        where: eq(users.id, relation.followingId),
      });
    }),
  );
  const validFollowing = followingDetails.filter(Boolean);

  return (
    <main className="flex min-h-screen flex-col items-center p-4">
      <h1 className="mb-8 text-4xl font-bold">
        {getDisplayName(user.name, user.username)} Urmărește
      </h1>
      {validFollowing.length === 0 ? (
        <p>Acest utilizator nu urmează pe nimeni.</p>
      ) : (
        <div className="grid w-full max-w-[650px] grid-cols-1 gap-4 md:grid-cols-2">
          {validFollowing.map((following) => (
            <Link
              key={following!.id}
              href={`/user/${following!.id}`}
              className="flex items-center gap-4 rounded-lg border border-primary/20 bg-background p-3 transition-colors hover:border-primary/50 hover:bg-primary/5"
            >
              <Image
                src={following!.avatar ?? "/default-avatar.png"}
                alt={`${following!.username}'s avatar`}
                width={60}
                height={60}
                className="rounded-full"
              />
              <div className="min-w-0">
                <h2 className="truncate text-xl font-medium">
                  {getDisplayName(following!.name, following!.username)}
                </h2>
                <p className="text-xs text-text-muted">
                  @{following!.username}
                </p>
                {following!.location && (
                  <p className="text-sm text-text-muted">
                    <CountryLabel location={following!.location} />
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
