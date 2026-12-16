import { MessagesClient } from "./MessagesClient";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const { userId } = await searchParams;
  return (
    <main className="min-h-screen bg-background text-text">
      <MessagesClient initialUserId={userId} />
    </main>
  );
}
