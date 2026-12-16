import { SearchClient } from "./SearchClient";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  return (
    <main className="mx-auto max-w-[1500px] p-6">
      <SearchClient initialQuery={q ?? ""} />
    </main>
  );
}
