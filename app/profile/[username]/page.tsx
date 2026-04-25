import Link from "next/link";
import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";

interface PageProps {
  params: Promise<{ username: string }>;
}

const TIME_CONTROL_LABEL: Record<string, string> = {
  bullet: "Пуля",
  blitz: "Блиц",
  rapid: "Рапид",
};

const REASON_LABELS: Record<string, string> = {
  checkmate: "мат",
  stalemate: "пат",
  draw: "ничья",
  timeout: "флаг",
  resign: "сдача",
  "agreed-draw": "ничья по соглашению",
  insufficient: "мало материала",
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .ilike("username", username)
    .maybeSingle();

  if (!profile) notFound();

  const { data: games } = await supabase
    .from("games")
    .select("*")
    .or(`white_id.eq.${profile.id},black_id.eq.${profile.id}`)
    .order("created_at", { ascending: false })
    .limit(50);

  const totalGames =
    profile.bullet_games + profile.blitz_games + profile.rapid_games;
  const totalWins = profile.bullet_wins + profile.blitz_wins + profile.rapid_wins;
  const totalLosses =
    profile.bullet_losses + profile.blitz_losses + profile.rapid_losses;
  const totalDraws = totalGames - totalWins - totalLosses;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4">
        {/* Header card */}
        <section className="rounded-xl border border-white/10 bg-white/5 p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-3xl font-bold uppercase text-white">
              {profile.username[0]}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-bold sm:text-3xl">{profile.username}</h1>
              {profile.city && (
                <p className="mt-1 text-sm text-white/60">📍 {profile.city}</p>
              )}
              <p className="mt-1 text-xs text-white/40">
                На Gambit с {formatDate(profile.created_at)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
              <Stat label="Партий" value={totalGames} />
              <Stat
                label="W / D / L"
                value={`${totalWins} / ${totalDraws} / ${totalLosses}`}
              />
            </div>
          </div>
        </section>

        {/* Ratings */}
        <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <RatingCard
            label="Пуля"
            rating={profile.bullet_rating}
            games={profile.bullet_games}
            wins={profile.bullet_wins}
            losses={profile.bullet_losses}
          />
          <RatingCard
            label="Блиц"
            rating={profile.blitz_rating}
            games={profile.blitz_games}
            wins={profile.blitz_wins}
            losses={profile.blitz_losses}
          />
          <RatingCard
            label="Рапид"
            rating={profile.rapid_rating}
            games={profile.rapid_games}
            wins={profile.rapid_wins}
            losses={profile.rapid_losses}
          />
        </section>

        {/* Games */}
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Последние партии</h2>
          {!games || games.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-8 text-center text-sm text-white/50">
              Партий пока нет.{" "}
              <Link href="/gambit" className="text-emerald-400 hover:underline">
                Сыграть
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-white/10 bg-white/5">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-left text-xs uppercase tracking-wider text-white/50">
                  <tr>
                    <th className="px-3 py-2 sm:px-4">Соперник</th>
                    <th className="px-3 py-2">Режим</th>
                    <th className="px-3 py-2">Результат</th>
                    <th className="hidden px-3 py-2 sm:table-cell">Δ</th>
                    <th className="hidden px-3 py-2 md:table-cell">Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((g) => {
                    const playedWhite = g.white_id === profile.id;
                    const opponent = playedWhite ? g.black_username : g.white_username;
                    const isAi = g.mode === "ai";
                    const playerWon =
                      g.winner === (playedWhite ? "w" : "b");
                    const isDraw = g.winner === "draw" || g.winner == null;
                    const ratingChange =
                      playedWhite
                        ? (g.white_rating_after ?? 0) - (g.white_rating_before ?? 0)
                        : (g.black_rating_after ?? 0) - (g.black_rating_before ?? 0);

                    return (
                      <tr key={g.id} className="border-t border-white/5 hover:bg-white/5">
                        <td className="px-3 py-2 sm:px-4">
                          <Link
                            href={`/analysis/${g.id}`}
                            className="flex items-center gap-2 hover:underline"
                          >
                            <span className="text-xs text-white/40">
                              {playedWhite ? "♔" : "♚"}
                            </span>
                            <span className="truncate">{opponent}</span>
                            {isAi && (
                              <span className="rounded-sm bg-white/10 px-1 py-0.5 text-[9px] uppercase text-white/50">
                                ИИ
                              </span>
                            )}
                            {g.is_rated && !isAi && (
                              <span className="rounded-sm bg-amber-500/20 px-1 py-0.5 text-[9px] uppercase text-amber-300">
                                Рейт
                              </span>
                            )}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-white/70">
                          {TIME_CONTROL_LABEL[g.time_control] ?? g.time_control}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={
                              isDraw
                                ? "rounded-sm bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-white/70"
                                : playerWon
                                ? "rounded-sm bg-emerald-500/20 px-1.5 py-0.5 text-xs font-semibold text-emerald-300"
                                : "rounded-sm bg-red-500/20 px-1.5 py-0.5 text-xs font-semibold text-red-300"
                            }
                          >
                            {isDraw ? "½" : playerWon ? "1" : "0"}
                          </span>
                          <span className="ml-2 text-xs text-white/40">
                            {REASON_LABELS[g.reason] ?? g.reason}
                          </span>
                        </td>
                        <td className="hidden px-3 py-2 sm:table-cell">
                          {g.is_rated && ratingChange !== 0 ? (
                            <span
                              className={
                                ratingChange > 0
                                  ? "text-xs font-semibold text-emerald-300"
                                  : "text-xs font-semibold text-red-300"
                              }
                            >
                              {ratingChange > 0 ? "+" : ""}
                              {ratingChange}
                            </span>
                          ) : (
                            <span className="text-xs text-white/30">—</span>
                          )}
                        </td>
                        <td className="hidden px-3 py-2 text-xs text-white/50 md:table-cell">
                          {formatDate(g.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-center">
      <div className="text-[10px] uppercase tracking-wider text-white/50">{label}</div>
      <div className="text-sm font-bold tabular-nums">{value}</div>
    </div>
  );
}

function RatingCard({
  label,
  rating,
  games,
  wins,
  losses,
}: {
  label: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-white/50">
        {label}
      </div>
      <div className="mt-1 text-3xl font-bold tabular-nums">{rating}</div>
      <div className="mt-1 text-xs text-white/50">
        {games} партий · {wins}W / {losses}L
      </div>
    </div>
  );
}
