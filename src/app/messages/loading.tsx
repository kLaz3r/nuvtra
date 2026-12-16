import { Skeleton } from "~/components/ui/skeleton";

export default function MessagesLoading() {
  return (
    <main className="mx-auto flex min-h-[75vh] w-full max-w-[1000px] flex-col gap-4 px-4 py-6 text-text md:flex-row">
      <Skeleton className="h-72 w-full md:w-72" />
      <Skeleton className="h-[60vh] flex-1" />
    </main>
  );
}
