import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function AnalysisLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-2 h-6 w-64" />
          <Skeleton className="mt-2 h-3 w-48" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)_320px]">
          <Skeleton className="hidden h-[640px] w-7 lg:block" />
          <div className="mx-auto w-full max-w-[640px]">
            <div className="aspect-square w-full">
              <Skeleton className="h-full w-full rounded-lg" />
            </div>
          </div>
          <Skeleton className="hidden h-[640px] w-full rounded-lg lg:block" />
        </div>
      </div>
    </AppShell>
  );
}
