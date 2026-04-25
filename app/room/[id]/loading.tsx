import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function RoomLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
          {/* Board column */}
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
            {/* Opponent strip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
              <Skeleton className="h-12 w-44" />
            </div>
            <Skeleton className="h-6 w-32" />

            {/* Board */}
            <div className="aspect-square w-full max-w-[640px]">
              <Skeleton className="h-full w-full rounded-lg" />
            </div>

            {/* Player strip */}
            <Skeleton className="h-6 w-32" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
              <Skeleton className="h-12 w-44" />
            </div>

            <div className="flex gap-2">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 flex-1" />
            </div>
          </div>

          <div className="hidden h-[640px] lg:block">
            <Skeleton className="h-full w-full" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
