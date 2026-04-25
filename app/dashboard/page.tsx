import Link from "next/link";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";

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

function computeStreak(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const days = new Set(
    dates.map((d) => {
      const dd = new Date(d);
      dd.setUTCHours(0, 0, 0, 0);
      return dd.getTime();
    })
  );
  let streak = 0;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  let cursor = today.getTime();
  // Allow today OR yesterday as the first day so a player who hasn't played
  // yet today doesn't see "0 подряд".
  if (!days.has(cursor)) {
    cursor -= 86_400_000;
    if (!days.has(cursor)) return 0;
  }
  while (days.has(cursor)) {
    streak++;
    cursor -= 86_400_000;
  }
  return streak;
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=/dashboard");

  // Run profile + games queries in parallel — they only depend on user.id.
  // We also drop the separate "game dates for streak" query and reuse the
  // games-list query (limit raised to 120 to cover both display and streak).
  const [profileRes, gamesRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("games")
      .select("*")
      .or(`white_id.eq.${user.id},black_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(120),
  ]);

  const profile = profileRes.data;
  if (!profile) redirect("/auth/login");

  const allGames = gamesRes.data ?? [];
  const recentGames = allGames.slice(0, 8);
  const streak = computeStreak(allGames.map((g) => new Date(g.created_at)));
  const totalGames =
    profile.bullet_games + profile.blitz_games + profile.rapid_games;
  const totalWins = profile.bullet_wins + profile.blitz_wins + profile.rapid_wins;
  const totalLosses =
    profile.bullet_losses + profile.blitz_losses + profile.rapid_losses;
  const winRate =
    totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;
  const bestRating = Math.max(
    profile.bullet_rating,
    profile.blitz_rating,
    profile.rapid_rating
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-2xl font-bold uppercase">
              {profile.username[0]}
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">
                Привет, {profile.username}
              </h1>
              {profile.city && (
                <p className="text-sm text-white/50">📍 {profile.city}</p>
              )}
            </div>
          </div>
          <Link
            href={`/profile/${profile.username}`}
            className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 sm:text-sm"
          >
            Мой профиль →
          </Link>
        </div>

        {/* Stat tiles */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            icon="🔥"
            label="Подряд"
            value={streak}
            suffix={streak === 1 ? "день" : "дней"}
            tone="amber"
          />
          <StatTile
            icon="♟"
            label="Партий"
            value={totalGames}
            tone="default"
          />
          <StatTile
            icon="📈"
            label="Винрейт"
            value={`${winRate}%`}
            suffix={`${totalWins}/${totalLosses}`}
            tone="emerald"
          />
          <StatTile
            icon="🏆"
            label="Лучший рейтинг"
            value={bestRating}
            tone="purple"
          />
        </div>

        {/* Quick play row */}
        <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
          <ActionCard
            href="/gambit"
            badge="Игра"
            title="Сыграть с Stockfish"
            description="5 уровней сложности — от новичка до мастера."
            cta="Начать партию"
            accent="emerald"
            icon={<BoardArt variant="open" />}
          />
          <ActionCard
            href="/room/new"
            badge="Мультиплеер"
            title="Создать комнату"
            description="Пригласите друга по ссылке. Рейтинговая или дружеская партия."
            cta="Создать"
            accent="blue"
            icon={<BoardArt variant="middle" />}
          />
          <ActionCard
            href="/puzzles?mode=training"
            badge="Тактика"
            title="Решать задачи"
            description="Бесконечный поток позиций для тренировки. Влияет на ваш puzzle-рейтинг."
            cta="Начать тренировку"
            accent="violet"
            icon={<BoardArt variant="end" />}
          />
        </div>

        {/* Ratings + Recent split */}
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section>
            <h2 className="mb-3 text-lg font-bold">Рейтинги</h2>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <RatingMini label="Пуля" rating={profile.bullet_rating} games={profile.bullet_games} />
              <RatingMini label="Блиц" rating={profile.blitz_rating} games={profile.blitz_games} />
              <RatingMini label="Рапид" rating={profile.rapid_rating} games={profile.rapid_games} />
            </div>

            {/* Coming soon panel */}
            <div className="mt-4 rounded-lg border border-dashed border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-start gap-3">
                <div className="text-2xl">📚</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold">Уроки и задачи</div>
                  <p className="mt-0.5 text-xs text-white/50">
                    Дебюты, эндшпили, тактика — скоро появятся в Gambit.
                  </p>
                </div>
                <span className="rounded-sm bg-white/10 px-1.5 py-0.5 text-[9px] uppercase text-white/40">
                  скоро
                </span>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Последние партии</h2>
              <Link
                href={`/profile/${profile.username}`}
                className="text-xs text-emerald-400 hover:underline"
              >
                Все →
              </Link>
            </div>
            {!recentGames || recentGames.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-8 text-center text-sm text-white/50">
                Партий пока нет. Сыграйте первую!
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-white/10 bg-white/5">
                <ul className="divide-y divide-white/5">
                  {recentGames.map((g) => {
                    const playedWhite = g.white_id === profile.id;
                    const opponent = playedWhite ? g.black_username : g.white_username;
                    const isAi = g.mode === "ai";
                    const playerWon = g.winner === (playedWhite ? "w" : "b");
                    const isDraw = g.winner === "draw" || g.winner == null;
                    const ratingChange = playedWhite
                      ? (g.white_rating_after ?? 0) - (g.white_rating_before ?? 0)
                      : (g.black_rating_after ?? 0) - (g.black_rating_before ?? 0);

                    return (
                      <li key={g.id}>
                        <Link
                          href={`/analysis/${g.id}`}
                          className="flex items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-white/5"
                        >
                          <span
                            className={
                              isDraw
                                ? "flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-xs font-bold text-white/70"
                                : playerWon
                                ? "flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/20 text-xs font-bold text-emerald-300"
                                : "flex h-7 w-7 items-center justify-center rounded-md bg-red-500/20 text-xs font-bold text-red-300"
                            }
                          >
                            {isDraw ? "½" : playerWon ? "1" : "0"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 truncate">
                              <span className="text-xs text-white/40">{playedWhite ? "♔" : "♚"}</span>
                              <span className="truncate">{opponent}</span>
                              {isAi && (
                                <span className="rounded-sm bg-white/10 px-1 py-0.5 text-[9px] uppercase text-white/50">
                                  ИИ
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-white/40">
                              {TIME_CONTROL_LABEL[g.time_control]} · {REASON_LABELS[g.reason] ?? g.reason}
                            </div>
                          </div>
                          {g.is_rated && ratingChange !== 0 && (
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
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function StatTile({
  icon,
  label,
  value,
  suffix,
  tone,
}: {
  icon: string;
  label: string;
  value: string | number;
  suffix?: string;
  tone: "amber" | "default" | "emerald" | "purple";
}) {
  const toneClass =
    tone === "amber"
      ? "from-amber-500/15 to-amber-500/5 border-amber-500/20"
      : tone === "emerald"
      ? "from-emerald-500/15 to-emerald-500/5 border-emerald-500/20"
      : tone === "purple"
      ? "from-purple-500/15 to-purple-500/5 border-purple-500/20"
      : "from-white/5 to-white/[0.02] border-white/10";
  return (
    <div
      className={`rounded-xl border bg-gradient-to-br p-4 ${toneClass}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
          {label}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</span>
        {suffix && <span className="text-xs text-white/50">{suffix}</span>}
      </div>
    </div>
  );
}

function ActionCard({
  href,
  badge,
  title,
  description,
  cta,
  accent,
  icon,
}: {
  href: string;
  badge: string;
  title: string;
  description: string;
  cta: string;
  accent: "emerald" | "blue" | "violet";
  icon: React.ReactNode;
}) {
  const ctaClass =
    accent === "emerald"
      ? "bg-emerald-500 hover:bg-emerald-600"
      : accent === "blue"
      ? "bg-blue-500 hover:bg-blue-600"
      : "bg-violet-500 hover:bg-violet-600";
  const headerClass =
    accent === "emerald"
      ? "bg-gradient-to-br from-[#1a3a2e] to-[#0f1f1a]"
      : accent === "blue"
      ? "bg-gradient-to-br from-[#162a40] to-[#0d1722]"
      : "bg-gradient-to-br from-[#2a1a3e] to-[#16101f]";
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/5 transition-colors hover:border-white/20 hover:bg-white/[0.07]"
    >
      <div className={`relative h-32 overflow-hidden ${headerClass}`}>
        {icon}
        <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/80 backdrop-blur">
          {badge}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="text-base font-bold">{title}</div>
          <p className="mt-1 text-xs text-white/55">{description}</p>
        </div>
        <span
          className={`inline-block w-full rounded-md px-3 py-2 text-center text-sm font-semibold text-white transition-colors ${ctaClass}`}
        >
          {cta}
        </span>
      </div>
    </Link>
  );
}

function RatingMini({
  label,
  rating,
  games,
}: {
  label: string;
  rating: number;
  games: number;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-center">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{rating}</div>
      <div className="text-[10px] text-white/40">{games} парт.</div>
    </div>
  );
}

/** Pure-SVG mini chess decoration so the action cards have a unique visual
 *  without dragging the heavy react-chessboard into the dashboard. */
function BoardArt({ variant }: { variant: "open" | "middle" | "end" }) {
  const pieces =
    variant === "open"
      ? ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"]
      : variant === "middle"
      ? ["♛", "♝", " ", "♚", "♟", " ", "♞", "♜"]
      : ["♚", " ", " ", "♟", " ", " ", " ", "♔"];

  return (
    <div className="absolute inset-0 flex items-end justify-center pb-2 text-3xl text-white/30 sm:text-4xl">
      <div className="flex gap-0.5">
        {pieces.map((p, i) => (
          <span key={i} className="opacity-90">
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}
