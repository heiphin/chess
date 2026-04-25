import { headers } from "next/headers";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import type { PuzzleData } from "@/types/puzzle";
import PuzzlesView, { type UserStats, type PuzzleMode } from "./PuzzlesView";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ mode?: string }>;
}

async function fetchDailyPuzzle(): Promise<{
  puzzle: PuzzleData | null;
  error: string | null;
}> {
  try {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    if (!host) return { puzzle: null, error: null };
    const res = await fetch(`${proto}://${host}/api/puzzle/daily`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return {
        puzzle: null,
        error: "Не удалось загрузить задачу дня от Lichess.",
      };
    }
    const data = (await res.json()) as PuzzleData;
    return { puzzle: data, error: null };
  } catch (e) {
    return {
      puzzle: null,
      error: e instanceof Error ? e.message : "Ошибка сети",
    };
  }
}

async function fetchUserStats(userId: string): Promise<UserStats | null> {
  const supabase = await createClient();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [{ data: profile }, { data: attempts }] = await Promise.all([
    supabase
      .from("profiles")
      .select("puzzle_rating")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("puzzle_attempts")
      .select("solved,solved_at")
      .eq("user_id", userId)
      .order("solved_at", { ascending: true })
      .limit(2000),
  ]);

  if (!profile) return null;

  const list = attempts ?? [];
  const solvedTotal = list.filter((a) => a.solved).length;
  const solvedToday = list.filter(
    (a) => a.solved && new Date(a.solved_at) >= todayStart
  ).length;

  // Best streak: longest consecutive run of solved=true in chronological order.
  let bestStreak = 0;
  let current = 0;
  for (const a of list) {
    if (a.solved) {
      current += 1;
      if (current > bestStreak) bestStreak = current;
    } else {
      current = 0;
    }
  }

  return {
    puzzleRating: profile.puzzle_rating,
    solvedToday,
    solvedTotal,
    bestStreak,
  };
}

export default async function PuzzlesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const mode: PuzzleMode = sp.mode === "training" ? "training" : "daily";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Daily fetched only when on the daily tab — training pulls its first
  // puzzle on the client side once it knows the user's puzzle rating.
  const [daily, stats] = await Promise.all([
    mode === "daily" ? fetchDailyPuzzle() : Promise.resolve({ puzzle: null, error: null }),
    user ? fetchUserStats(user.id) : Promise.resolve(null),
  ]);

  return (
    <AppShell>
      <PuzzlesView
        mode={mode}
        isAuthed={!!user}
        initialDaily={daily.puzzle}
        initialDailyError={daily.error}
        initialStats={stats}
      />
    </AppShell>
  );
}
