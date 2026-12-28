import { Skeleton } from "@/components/ui/skeleton";

export default function MyClubTasksLoading() {
  return (
    <div
      role="status"
      aria-label="جارٍ تحميل المهام"
      className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-8 py-10 pb-16 md:gap-10 md:py-14"
    >
      <Skeleton className="h-11 w-64 rounded-xl" />
      <div className="rounded-3xl border border-border/70 bg-linear-to-b from-primary/8 to-transparent px-6 py-8 md:px-10 md:py-10">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-[4.5rem] rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <span className="sr-only">جارٍ تحميل المهام…</span>
    </div>
  );
}
