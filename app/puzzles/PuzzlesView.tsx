"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { PuzzleData } from "@/types/puzzle";
import PuzzleBoard from "./PuzzleBoard";
import CountdownTimer from "./CountdownTimer";

export type PuzzleMode = "daily" | "training";

export interface UserStats {
  puzzleRating: number;
  solvedToday: number;
  solvedTotal: number;
  bestStreak: number;
}

interface PuzzlesViewProps {
  mode: PuzzleMode;
  isAuthed: boolean;
  initialDaily: PuzzleData | null;
  initialDailyError: string | null;
  initialStats: UserStats | null;
}

const TRAINING_AUTO_NEXT_DELAY_MS = 1500;

export default function PuzzlesView({
  mode,
  isAuthed,
  initialDaily,
  initialDailyError,
  initialStats,
}: PuzzlesViewProps) {
  const supabase = createClient();
  const [puzzle, setPuzzle] = useState<PuzzleData | null>(
    mode === "daily" ? initialDaily : null
  );
  const [puzzleError, setPuzzleError] = useState<string | null>(
    mode === "daily" ? initialDailyError : null
  );
  const [loadingNext, setLoadingNext] = useState(false);
  const [stats, setStats] = useState<UserStats | null>(initialStats);
  const [resolved, setResolved] = useState<{
    solved: boolean;
    attempts: number;
    ratingChange: number | null;
  } | null>(null);
  /** Bumped on Restart to force PuzzleBoard remount with a clean state. */
  const [restartKey, setRestartKey] = useState(0);
  const submittingRef = useRef(false);
  const autoNextTimerRef = useRef<number | null>(null);

  const userToMove =
    puzzle && puzzle.fen.split(" ")[1] === "w" ? "white" : "black";

  const fetchTrainingPuzzle = useCallback(async () => {
    setLoadingNext(true);
    setPuzzleError(null);
    setResolved(null);
    submittingRef.current = false;
    try {
      const res = await fetch("/api/puzzle/random", { cache: "no-store" });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setPuzzleError(
          errBody.error ?? `Не удалось загрузить задачу (${res.status})`
        );
        setPuzzle(null);
        return;
      }
      const data = (await res.json()) as PuzzleData;
      setPuzzle(data);
    } catch (e) {
      setPuzzleError(e instanceof Error ? e.message : "Ошибка сети");
      setPuzzle(null);
    } finally {
      setLoadingNext(false);
    }
  }, []);

  // On mount in training mode, kick off the first puzzle fetch.
  useEffect(() => {
    if (mode !== "training") return;
    if (puzzle) return;
    if (loadingNext) return;
    fetchTrainingPuzzle();
    // run-once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Cleanup pending auto-next timer when the puzzle changes / unmount.
  useEffect(() => {
    return () => {
      if (autoNextTimerRef.current != null) {
        window.clearTimeout(autoNextTimerRef.current);
      }
    };
  }, []);

  const submitAttempt = useCallback(
    async (
      puzzleId: string,
      puzzleRating: number,
      solved: boolean,
      attempts: number
    ) => {
      if (!isAuthed) return null;
      if (submittingRef.current) return null;
      submittingRef.current = true;
      const { data, error } = await supabase.rpc("submit_puzzle_attempt", {
        p_puzzle_id: puzzleId,
        p_puzzle_rating: puzzleRating,
        p_solved: solved,
        p_attempts: attempts,
      });
      if (error) {
        console.error("[puzzles] submit failed:", error);
        return null;
      }
      return (data ?? {}) as {
        rating_change?: number;
        puzzle_rating?: number;
        already_attempted?: boolean;
      };
    },
    [isAuthed, supabase]
  );

  const onResolved = useCallback(
    async (result: { solved: boolean; attempts: number }) => {
      setResolved({ ...result, ratingChange: null });
      if (!puzzle) return;

      const payload = await submitAttempt(
        puzzle.id,
        puzzle.rating,
        result.solved,
        result.attempts
      );
      if (payload) {
        setResolved((r) =>
          r ? { ...r, ratingChange: payload.rating_change ?? 0 } : r
        );
        if (typeof payload.puzzle_rating === "number") {
          setStats((s) =>
            s
              ? {
                  ...s,
                  puzzleRating: payload.puzzle_rating!,
                  solvedToday:
                    result.solved && !payload.already_attempted
                      ? s.solvedToday + 1
                      : s.solvedToday,
                  solvedTotal:
                    result.solved && !payload.already_attempted
                      ? s.solvedTotal + 1
                      : s.solvedTotal,
                }
              : s
          );
        }
      }

      // Training mode: auto-load the next puzzle after a short pause.
      if (mode === "training") {
        if (autoNextTimerRef.current != null) {
          window.clearTimeout(autoNextTimerRef.current);
        }
        autoNextTimerRef.current = window.setTimeout(() => {
          fetchTrainingPuzzle();
        }, TRAINING_AUTO_NEXT_DELAY_MS);
      }
    },
    [puzzle, submitAttempt, mode, fetchTrainingPuzzle]
  );

  const giveUp = useCallback(() => {
    if (!puzzle || resolved) return;
    setResolved({ solved: false, attempts: 99, ratingChange: null });
    submitAttempt(puzzle.id, puzzle.rating, false, 99).then((payload) => {
      if (payload) {
        setResolved((r) =>
          r ? { ...r, ratingChange: payload.rating_change ?? 0 } : r
        );
        if (typeof payload.puzzle_rating === "number") {
          setStats((s) =>
            s ? { ...s, puzzleRating: payload.puzzle_rating! } : s
          );
        }
      }
      if (mode === "training") {
        if (autoNextTimerRef.current != null) {
          window.clearTimeout(autoNextTimerRef.current);
        }
        autoNextTimerRef.current = window.setTimeout(() => {
          fetchTrainingPuzzle();
        }, TRAINING_AUTO_NEXT_DELAY_MS);
      }
    });
  }, [puzzle, resolved, submitAttempt, mode, fetchTrainingPuzzle]);

  const restart = useCallback(() => {
    if (!puzzle) return;
    setResolved(null);
    submittingRef.current = false;
    setRestartKey((k) => k + 1);
  }, [puzzle]);

  const skip = useCallback(() => {
    if (autoNextTimerRef.current != null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    fetchTrainingPuzzle();
  }, [fetchTrainingPuzzle]);

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-4">
      {/* Title + tabs */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Задачи</h1>
          <p className="mt-1 text-sm text-white/60">
            Тактические задачи из базы Lichess.
          </p>
        </div>
        {mode === "daily" && (
          <div className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60">
            <span>Новая задача дня через</span>
            <CountdownTimer />
          </div>
        )}
      </div>

      {/* Mode tabs */}
      <div className="mt-4 flex gap-1 border-b border-white/10">
        <Link
          href="/puzzles"
          prefetch={false}
          className={cn(
            "border-b-2 px-4 py-2 text-sm font-medium transition-colors",
            mode === "daily"
              ? "border-emerald-400 text-white"
              : "border-transparent text-white/55 hover:text-white"
          )}
        >
          Задача дня
        </Link>
        <Link
          href="/puzzles?mode=training"
          prefetch={false}
          className={cn(
            "border-b-2 px-4 py-2 text-sm font-medium transition-colors",
            mode === "training"
              ? "border-emerald-400 text-white"
              : "border-transparent text-white/55 hover:text-white"
          )}
        >
          Тренировка
        </Link>
      </div>

      {/* Stats row */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatCard
          label="Рейтинг паззлов"
          value={stats ? stats.puzzleRating : "—"}
          hint={isAuthed ? undefined : "войдите, чтобы сохранять"}
        />
        <StatCard
          label="Решено сегодня"
          value={stats ? stats.solvedToday : "—"}
        />
        <StatCard
          label="Лучшая серия"
          value={stats ? stats.bestStreak : "—"}
        />
      </div>

      {/* Main: board + side panel */}
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
        <div className="mx-auto w-full max-w-[640px]">
          {puzzleError && (
            <div className="mb-3 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {puzzleError}
            </div>
          )}
          {!puzzle && !puzzleError && (
            <div className="aspect-square w-full animate-pulse rounded-lg bg-white/5" />
          )}
          {puzzle && (
            <PuzzleBoard
              key={`${puzzle.id}-${restartKey}`}
              puzzleId={puzzle.id}
              fen={puzzle.fen}
              solution={puzzle.solution}
              lastMove={puzzle.lastMove}
              onResolved={onResolved}
            />
          )}
        </div>

        <div className="flex flex-col gap-3">
          {puzzle && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-white/50">
                {mode === "daily" ? "Задача дня" : "Тренировка"}
              </div>
              <div className="mt-2 text-base font-semibold">
                Ход {userToMove === "white" ? "белых" : "чёрных"}.
              </div>
              <div className="mt-1 text-xs text-white/50">
                Найдите лучшее продолжение.
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono tabular-nums text-white/80">
                  {puzzle.rating}
                </span>
                {puzzle.themes.slice(0, 4).map((t) => (
                  <span
                    key={t}
                    className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-white/60"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {resolved && (
            <div
              className={cn(
                "rounded-lg border p-4 text-sm",
                resolved.solved
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                  : "border-red-500/40 bg-red-500/10 text-red-200"
              )}
            >
              <div className="font-semibold">
                {resolved.solved
                  ? resolved.attempts === 1
                    ? "Решено с первой попытки"
                    : `Решено с ${resolved.attempts}-й попытки`
                  : "Решение не угадано"}
              </div>
              {resolved.ratingChange != null && resolved.ratingChange !== 0 && (
                <div className="mt-1 text-xs">
                  Рейтинг паззлов:{" "}
                  <span
                    className={
                      resolved.ratingChange > 0
                        ? "font-mono font-semibold text-emerald-300"
                        : "font-mono font-semibold text-red-300"
                    }
                  >
                    {resolved.ratingChange > 0 ? "+" : ""}
                    {resolved.ratingChange}
                  </span>
                </div>
              )}
              {mode === "training" && (
                <div className="mt-2 text-[11px] text-white/50">
                  Следующая задача загрузится автоматически…
                </div>
              )}
            </div>
          )}

          {/* Action buttons. Layout differs per mode. */}
          {mode === "daily" ? (
            <div className="flex gap-2">
              {!resolved && puzzle && (
                <button
                  onClick={giveUp}
                  className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10"
                >
                  Сдаться
                </button>
              )}
              <button
                onClick={restart}
                disabled={!puzzle}
                className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 disabled:opacity-50"
              >
                Рестарт
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              {!resolved && puzzle && (
                <button
                  onClick={giveUp}
                  className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10"
                >
                  Сдаться
                </button>
              )}
              <button
                onClick={skip}
                disabled={loadingNext}
                className="flex-1 rounded-md bg-emerald-500 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
              >
                {loadingNext ? "Загрузка…" : "Следующая задача"}
              </button>
            </div>
          )}

          {!isAuthed && (
            <p className="text-xs text-white/40">
              Войдите в аккаунт, чтобы рейтинг паззлов и серия сохранялись.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-white/35">{hint}</div>}
    </div>
  );
}
