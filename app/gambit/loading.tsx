import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function GambitLoading() {
  return (
    <AppShell>
      <div className="border-b border-white/5 bg-[#13131f]/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-8 w-32" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
          <div className="text-6xl text-emerald-400/30">♟</div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
          <Skeleton className="mt-2 h-12 w-48" />
        </div>
      </div>
    </AppShell>
  );
}
