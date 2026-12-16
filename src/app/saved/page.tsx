import InfinitePosts from "~/components/InfinitePosts.client";

export default function SavedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-background px-2 py-6 text-text">
      <h1 className="text-2xl font-semibold">Postări salvate</h1>
      <InfinitePosts saved />
    </main>
  );
}
