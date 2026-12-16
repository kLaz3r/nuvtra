import { Skeleton } from "~/components/ui/skeleton";

export default function SearchLoading() {
  return (
    <main className="mx-auto flex max-w-[1500px] flex-col gap-6 p-6 text-text">
      <Skeleton className="mx-auto h-10 w-full max-w-xl" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      </div>
    </main>
  );
}
