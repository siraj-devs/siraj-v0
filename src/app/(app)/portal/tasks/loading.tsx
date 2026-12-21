import { Skeleton } from "@/components/ui/skeleton";

export default function PortalTasksLoading() {
  return (
    <div
      role="status"
      aria-label="جارٍ تحميل المهام"
      className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-8 py-10 pb-16 md:gap-10 md:py-14"
    >
      <div className="rounded-3xl border border-border/70 bg-linear-to-b from-primary/8 to-transparent px-6 py-8 md:px-10 md:py-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-36" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-11 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
        <div className="rounded-xl border bg-card p-3 shadow-sm sm:p-4 lg:col-start-2 lg:row-start-1">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="size-9" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="size-9" />
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={index} className="h-[4.5rem] rounded-lg" />
            ))}
          </div>
        </div>

        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
          <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="border-b bg-muted/40 px-4 py-2.5">
              <Skeleton className="h-3 w-32" />
            </div>
            <ul className="divide-y">
              {Array.from({ length: 3 }, (_, index) => (
                <li key={index} className="flex items-start gap-3 px-4 py-4">
                  <Skeleton className="size-5" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <span className="sr-only">جارٍ تحميل المهام…</span>
    </div>
  );
}
