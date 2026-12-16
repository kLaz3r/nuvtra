import { redirect } from "next/navigation";
import FeedClient, { type CurrentUser } from "~/app/feed/FeedClient";
import { getCurrentUser } from "~/server/session";

export default async function FeedPage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) redirect("/sign-in");

  const user = sessionUser as typeof sessionUser & {
    username?: string | null;
    avatar?: string | null;
    location?: string | null;
    bio?: string | null;
    image?: string | null;
  };
  const currentUser: CurrentUser = {
    id: user.id,
    name: user.name ?? user.username ?? "user",
    username: user.username ?? user.name ?? "user",
    email: user.email ?? "",
    bio: user.bio ?? "",
    createdAt: "",
    location: user.location ?? "",
    avatar: user.avatar ?? user.image ?? null,
  };

  return <FeedClient currentUser={currentUser} />;
}
