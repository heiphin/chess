import { redirect } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import type { TimeControlId } from "@/types/chess";
import Sparkline from "./Sparkline";

type TabId = TimeControlId | "puzzles";

interface PageProps {
  searchParams: Promise<{ tc?: string }>;
}

const TAB_LABELS: Record<TabId, string> = {
  bullet: "Пуля",
  blitz: "Блиц",
  rapid: "Рапид",
  puzzles: "Задачи",
};

const TABS: TabId[] = ["bullet", "blitz", "rapid", "puzzles"];

const RATING_COL: Record<TimeControlId, keyof Profile> = {
  bullet: "bullet_rating",
  blitz: "blitz_rating",
  rapid: "rapid_rating",
};

const GAMES_COL: Record<TimeControlId, keyof Profile> = {
  bullet: "bullet_games",
  blitz: "blitz_games",
  rapid: "rapid_games",
};

const TOP_LIMIT = 30;
const HISTORY_PER_USER = 20;
const PUZZLE_DEFAULT_RATING = 800;

interface LeaderRow {
  profile: Profile;
  rating: number;
  count: number;
  history: number[];
}

export default async function RatingsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const tab: TabId = (TABS as readonly string[]).includes(sp.tc ?? "")
    ? (sp.tc as TabId)
    : "blitz";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?next=/ratings?tc=${tab}`);

  const rows: LeaderRow[] =
    tab === "puzzles"
      ? await loadPuzzleRows(supabase)
      : await loadTcRows(supabase, tab);

  const countLabel = tab === "puzzles" ? "Решено" : "Партий";
  const emptyMsg =
    tab === "puzzles"
      ? "Никто ещё не решил ни одной задачи."
      : `Пока никто не сыграл ни одной партии в контроле «${TAB_LABELS[tab]}».`;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Рейтинги</h1>
        <p className="mt-1 text-sm text-white/60">
          Лучшие игроки по выбранному режиму.
        </p>

        {/* Tabs */}
        <div className="mt-5 flex gap-1 border-b border-white/10">
          {TABS.map((id) => (
            <Link
              key={id}
              href={`/ratings?tc=${id}`}
              prefetch={false}
              className={cn(
                "border-b-2 px-4 py-2 text-sm font-medium transition-colors",
                id === tab
                  ? "border-emerald-400 text-white"
                  : "border-transparent text-white/55 hover:text-white"
              )}
            >
              {TAB_LABELS[id]}
            </Link>
          ))}
        </div>

        {/* Table */}
        {rows.length === 0 ? (
          <div className="mt-6 rounded-lg border border-white/10 bg-white/5 px-4 py-10 text-center text-sm text-white/50">
            {emptyMsg}
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-lg border border-white/10 bg-white/5">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-[11px] uppercase tracking-wider text-white/50">
                <tr>
                  <th className="w-12 px-3 py-2 text-center">#</th>
                  <th className="px-3 py-2">Игрок</th>
                  <th className="hidden px-3 py-2 sm:table-cell">Город</th>
                  <th className="px-3 py-2 text-right">Рейтинг</th>
                  <th className="hidden px-3 py-2 text-right md:table-cell">
                    {countLabel}
                  </th>
                  <th className="hidden px-3 py-2 lg:table-cell">Динамика</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const isCurrentUser = r.profile.id === user.id;
                  return (
                    <tr
                      key={r.profile.id}
                      className={cn(
                        "border-t border-white/5 hover:bg-white/5",
                        isCurrentUser && "bg-emerald-500/5"
                      )}
                    >
                      <td className="px-3 py-2 text-center font-mono text-xs text-white/40 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="px-3 py-2">
                        <Link
                          href={`/profile/${r.profile.username}`}
                          className="flex items-center gap-2.5 hover:underline"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold uppercase text-emerald-200">
                            {r.profile.username[0]}
                          </span>
                          <span className="truncate">{r.profile.username}</span>
                        </Link>
                      </td>
                      <td className="hidden px-3 py-2 text-white/60 sm:table-cell">
                        {r.profile.city ? (
                          <span className="truncate">{r.profile.city}</span>
                        ) : (
                          <span className="text-white/25">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {r.rating}
                      </td>
                      <td className="hidden px-3 py-2 text-right tabular-nums text-white/60 md:table-cell">
                        {r.count}
                      </td>
                      <td className="hidden px-3 py-2 lg:table-cell">
                        <Sparkline values={r.history} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-3 text-xs text-white/40">
          {tab === "puzzles"
            ? `В рейтинге — игроки, делавшие хотя бы одну попытку. Динамика — последние ${HISTORY_PER_USER} рейтинговых изменений.`
            : `В рейтинге показаны игроки с хотя бы одной сыгранной партией в этом контроле. Динамика — последние ${HISTORY_PER_USER} рейтинговых партий.`}
        </p>
      </div>
    </AppShell>
  );
}

// ===================== loaders =====================

type SBClient = Awaited<ReturnType<typeof createClient>>;

async function loadTcRows(
  supabase: SBClient,
  tc: TimeControlId
): Promise<LeaderRow[]> {
  const ratingCol = RATING_COL[tc];
  const gamesCol = GAMES_COL[tc];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .gt(gamesCol, 0)
    .order(ratingCol, { ascending: false })
    .limit(TOP_LIMIT);

  const list: Profile[] = profiles ?? [];
  if (list.length === 0) return [];

  const profileIds = list.map((p) => p.id);
  const idList = profileIds.join(",");
  const { data: gamesData } = await supabase
    .from("games")
    .select(
      "white_id,black_id,white_rating_after,black_rating_after,created_at"
    )
    .eq("time_control", tc)
    .eq("is_rated", true)
    .or(`white_id.in.(${idList}),black_id.in.(${idList})`)
    .order("created_at", { ascending: false })
    .limit(2000);

  // Pulled DESC; collect first HISTORY_PER_USER per user, then reverse so the
  // sparkline reads chronologically left→right.
  const reversed = new Map<string, number[]>();
  for (const id of profileIds) reversed.set(id, []);
  for (const g of gamesData ?? []) {
    if (g.white_id && reversed.has(g.white_id) && g.white_rating_after != null) {
      const arr = reversed.get(g.white_id)!;
      if (arr.length < HISTORY_PER_USER) arr.push(g.white_rating_after);
    }
    if (g.black_id && reversed.has(g.black_id) && g.black_rating_after != null) {
      const arr = reversed.get(g.black_id)!;
      if (arr.length < HISTORY_PER_USER) arr.push(g.black_rating_after);
    }
  }

  return list.map((p) => ({
    profile: p,
    rating: p[ratingCol] as number,
    count: p[gamesCol] as number,
    history: (reversed.get(p.id) ?? []).slice().reverse(),
  }));
}

async function loadPuzzleRows(supabase: SBClient): Promise<LeaderRow[]> {
  // Active puzzle players = users with at least one attempt. Distinct user_ids
  // pulled by deduping in JS (Postgrest has no first-class DISTINCT).
  const { data: idRows } = await supabase
    .from("puzzle_attempts")
    .select("user_id")
    .limit(20000);
  const userIds = Array.from(new Set((idRows ?? []).map((r) => r.user_id)));
  if (userIds.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .in("id", userIds)
    .order("puzzle_rating", { ascending: false })
    .limit(TOP_LIMIT);
  const list: Profile[] = profiles ?? [];
  if (list.length === 0) return [];

  const profileIds = list.map((p) => p.id);
  const { data: attempts } = await supabase
    .from("puzzle_attempts")
    .select("user_id,solved,rating_change,solved_at")
    .in("user_id", profileIds)
    .order("solved_at", { ascending: true });

  const byUser = new Map<
    string,
    { solved: boolean; rating_change: number }[]
  >();
  for (const id of profileIds) byUser.set(id, []);
  for (const a of attempts ?? []) {
    const arr = byUser.get(a.user_id);
    if (arr) {
      arr.push({
        solved: a.solved,
        rating_change: a.rating_change ?? 0,
      });
    }
  }

  return list.map((p) => {
    const ua = byUser.get(p.id) ?? [];
    // Reconstruct the rating curve by walking the rating_change column from
    // the default 800 baseline. Final value matches the stored puzzle_rating
    // up to rounding.
    let r = PUZZLE_DEFAULT_RATING;
    const series: number[] = [r];
    for (const a of ua) {
      r += a.rating_change;
      series.push(r);
    }
    return {
      profile: p,
      rating: p.puzzle_rating,
      count: ua.filter((a) => a.solved).length,
      history: series.slice(-HISTORY_PER_USER),
    };
  });
}
