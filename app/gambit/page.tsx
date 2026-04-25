"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Square } from "chess.js";
import { useChess } from "@/hooks/useChess";
import { useStockfish } from "@/hooks/useStockfish";
import { useClock } from "@/hooks/useClock";
import { useAuth } from "@/contexts/AuthContext";
import { createClient } from "@/lib/supabase/client";
import AppShell from "@/components/AppShell";
import Board from "@/components/chess/Board";
import Clock from "@/components/chess/Clock";
import MoveHistory from "@/components/chess/MoveHistory";
import EvalBar from "@/components/chess/EvalBar";
import CapturedPieces from "@/components/chess/CapturedPieces";
import GameSetupModal from "@/components/chess/GameSetupModal";
import GameResultModal from "@/components/chess/GameResultModal";
import {
  DIFFICULTY_LEVELS,
  TIME_CONTROLS,
  type ChessColor,
  type GameSettings,
} from "@/types/chess";

function resolvePlayerColor(choice: GameSettings["playerColor"]): ChessColor {
  if (choice === "white") return "w";
  if (choice === "black") return "b";
  return Math.random() < 0.5 ? "w" : "b";
}

export default function GambitPage() {
  const chess = useChess();
  const engine = useStockfish();
  const { user, profile } = useAuth();
  const supabase = createClient();

  const [setupOpen, setSetupOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [playerColor, setPlayerColor] = useState<ChessColor>("w");
  const [resultOpen, setResultOpen] = useState(false);
  const [evalCp, setEvalCp] = useState<number | undefined>(0);
  const [evalMate, setEvalMate] = useState<number | null>(null);
  const [drawNotice, setDrawNotice] = useState<string | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const savedRef = useRef(false);

  const timeControlConfig = useMemo(() => {
    const id = settings?.timeControl ?? "blitz";
    return TIME_CONTROLS.find((t) => t.id === id)!;
  }, [settings?.timeControl]);

  const difficultyConfig = useMemo(() => {
    const id = settings?.difficulty ?? "medium";
    return DIFFICULTY_LEVELS.find((d) => d.id === id)!;
  }, [settings?.difficulty]);

  const clock = useClock({
    initialMs: timeControlConfig.initialMs,
    incrementMs: timeControlConfig.incrementMs,
    onFlag: (loser) => {
      chess.forceResult({ winner: loser === "w" ? "b" : "w", reason: "timeout" });
    },
  });

  // Show result modal when game ends + persist to DB if logged in.
  useEffect(() => {
    if (!chess.isGameOver) return;
    clock.stop();
    const t = setTimeout(() => setResultOpen(true), 350);

    if (chess.result && settings && !savedRef.current) {
      savedRef.current = true;
      // Only save when the user is signed in. AI games don't change rating.
      if (user && profile) {
        const myRating =
          settings.timeControl === "bullet"
            ? profile.bullet_rating
            : settings.timeControl === "blitz"
            ? profile.blitz_rating
            : profile.rapid_rating;
        const aiUsername = `Stockfish (${difficultyConfig.label})`;
        const whiteUsername = playerColor === "w" ? profile.username : aiUsername;
        const blackUsername = playerColor === "b" ? profile.username : aiUsername;
        supabase
          .from("games")
          .insert({
            mode: "ai",
            time_control: settings.timeControl,
            is_rated: false,
            white_id: playerColor === "w" ? user.id : null,
            black_id: playerColor === "b" ? user.id : null,
            white_username: whiteUsername,
            black_username: blackUsername,
            white_rating_before: playerColor === "w" ? myRating : null,
            black_rating_before: playerColor === "b" ? myRating : null,
            white_rating_after: playerColor === "w" ? myRating : null,
            black_rating_after: playerColor === "b" ? myRating : null,
            winner: chess.result.winner === "draw" ? "draw" : chess.result.winner,
            reason: chess.result.reason,
            pgn: chess.pgn,
            ai_difficulty: difficultyConfig.id,
          })
          .select("id")
          .single()
          .then(({ data, error }) => {
            if (error) {
              console.error("[gambit] failed to save AI game:", error);
              return;
            }
            if (data) setSavedGameId(data.id);
          });
      }
    }

    return () => clearTimeout(t);
  }, [chess.isGameOver]); // eslint-disable-line react-hooks/exhaustive-deps

  const performMove = useCallback(
    (from: Square, to: Square, promotion?: string): boolean => {
      const move = chess.makeMove(from, to, promotion);
      if (!move) return false;
      const nextTurn: ChessColor = move.color === "w" ? "b" : "w";
      clock.switchTo(nextTurn);
      return true;
    },
    [chess, clock]
  );

  const aiThinkingRef = useRef(false);
  useEffect(() => {
    if (!settings || !engine.ready || chess.isGameOver) return;
    if (chess.turn === playerColor) return;
    if (aiThinkingRef.current) return;

    aiThinkingRef.current = true;
    setAiThinking(true);
    const fenAtRequest = chess.fen;
    const minDelay = 300 + Math.floor(Math.random() * 200);
    const startedAt = Date.now();

    engine
      .requestBestMove(fenAtRequest, difficultyConfig.depth)
      .then((res) => {
        if (!res || !res.move) return;
        if (chess.fen !== fenAtRequest) return;
        const elapsed = Date.now() - startedAt;
        const wait = Math.max(0, minDelay - elapsed);
        setTimeout(() => {
          if (chess.isGameOver) return;
          const from = res.move.slice(0, 2) as Square;
          const to = res.move.slice(2, 4) as Square;
          const promo = res.move.length === 5 ? res.move[4] : undefined;
          performMove(from, to, promo);
        }, wait);
      })
      .finally(() => {
        aiThinkingRef.current = false;
        setAiThinking(false);
      });
  }, [
    chess.fen,
    chess.turn,
    chess.isGameOver,
    engine,
    settings,
    playerColor,
    difficultyConfig.depth,
    performMove,
  ]);

  // Eval bar: only run when it's the player's turn (avoids racing with AI go request).
  useEffect(() => {
    if (!settings || !engine.ready || chess.isGameOver) return;
    if (chess.turn !== playerColor) return;
    let cancelled = false;
    const fenAtRequest = chess.fen;
    engine.requestEval(fenAtRequest, 12).then((res) => {
      if (cancelled || !res) return;
      if (chess.fen !== fenAtRequest) return;
      const sideToMove: ChessColor = fenAtRequest.split(" ")[1] === "w" ? "w" : "b";
      const sign = sideToMove === "w" ? 1 : -1;
      setEvalCp(res.cp != null ? res.cp * sign : undefined);
      setEvalMate(res.mate != null ? res.mate * sign : null);
    });
    return () => {
      cancelled = true;
    };
  }, [chess.fen, chess.turn, chess.isGameOver, engine, settings, playerColor]);

  useEffect(() => {
    if (!drawNotice) return;
    const t = setTimeout(() => setDrawNotice(null), 4000);
    return () => clearTimeout(t);
  }, [drawNotice]);

  const handleStart = (s: GameSettings) => {
    if (engine.error) {
      setDrawNotice("Движок не загрузился — игра против ИИ недоступна. Проверьте интернет.");
      return;
    }
    const color = resolvePlayerColor(s.playerColor);
    setPlayerColor(color);
    setSettings(s);
    const tc = TIME_CONTROLS.find((t) => t.id === s.timeControl)!;
    chess.reset();
    clock.reset(tc.initialMs);
    setEvalCp(0);
    setEvalMate(null);
    setResultOpen(false);
    setSetupOpen(false);
    setSavedGameId(null);
    savedRef.current = false;
    clock.start("w");
  };

  const handlePlayAgain = () => {
    setResultOpen(false);
    setSetupOpen(true);
  };

  const handleResign = () => {
    if (chess.isGameOver) return;
    chess.forceResult({ winner: playerColor === "w" ? "b" : "w", reason: "resign" });
  };

  const handleOfferDraw = () => {
    if (chess.isGameOver || !settings) return;
    const playerSign = playerColor === "w" ? 1 : -1;
    const evalForPlayer = (evalCp ?? 0) * playerSign;
    if (evalMate != null && Math.sign(evalMate) === playerSign) {
      setDrawNotice("Соперник отклонил предложение ничьей: у него мат!");
      return;
    }
    if (evalForPlayer >= -50 && evalForPlayer <= 50) {
      chess.forceResult({ winner: "draw", reason: "agreed-draw" });
    } else if (evalForPlayer > 100) {
      setDrawNotice("Соперник отклонил предложение ничьей: позиция в вашу пользу.");
    } else {
      setDrawNotice("Соперник отклонил предложение ничьей.");
    }
  };

  const isPlayerTurn = !!settings && chess.turn === playerColor && !chess.isGameOver;

  const playerLabel = playerColor === "w" ? "Белые" : "Чёрные";
  const opponentLabel = playerColor === "w" ? "Чёрные" : "Белые";
  const playerName = profile?.username ?? "Гость";
  const playerRating =
    profile && settings
      ? settings.timeControl === "bullet"
        ? profile.bullet_rating
        : settings.timeControl === "blitz"
        ? profile.blitz_rating
        : profile.rapid_rating
      : 1200;

  return (
    <AppShell>
      <div className="border-b border-white/5 bg-[#13131f]/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2">
            <span
              className={
                engine.error
                  ? "rounded-full bg-red-500/20 px-2 py-1 text-[10px] font-semibold uppercase text-red-300"
                  : engine.ready
                  ? "rounded-full bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold uppercase text-emerald-300"
                  : "rounded-full bg-amber-500/20 px-2 py-1 text-[10px] font-semibold uppercase text-amber-300"
              }
              title={engine.error ?? undefined}
            >
              {engine.error ? "Движок: ошибка" : engine.ready ? "Движок готов" : "Загрузка движка…"}
            </span>
          </div>
          <button
            onClick={() => setSetupOpen(true)}
            className="rounded-md border border-white/20 bg-white/5 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            Новая партия
          </button>
        </div>
        {engine.error && (
          <div className="bg-red-500/10 px-4 py-2 text-center text-xs text-red-300">
            Не удалось загрузить Stockfish: {engine.error}
          </div>
        )}
      </div>

      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
        {!settings ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <div className="text-6xl">♟</div>
            <h1 className="text-3xl font-bold">Игра против Stockfish</h1>
            <p className="max-w-md text-white/60">
              Сразитесь с движком — пять уровней сложности, три контроля времени, eval-bar и
              анализ позиции.
            </p>
            <button
              onClick={() => setSetupOpen(true)}
              className="mt-2 rounded-md bg-emerald-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-emerald-600"
            >
              Начать партию
            </button>
            {!engine.ready && !engine.error && (
              <p className="mt-2 text-xs text-white/40">Загрузка движка…</p>
            )}
            {!user && (
              <p className="mt-4 max-w-md text-xs text-white/40">
                Войдите в аккаунт, чтобы партии сохранялись в истории.
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)_300px] lg:gap-6">
            {/* Eval bar — desktop only */}
            <div className="hidden lg:block">
              <div className="h-[640px]">
                <EvalBar cp={evalCp} mate={evalMate} orientation={playerColor} />
              </div>
            </div>

            {/* Board column */}
            <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
              {/* Opponent */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-base sm:h-10 sm:w-10 sm:text-lg">
                      🤖
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold sm:text-sm">
                        <span className="truncate">Stockfish ({difficultyConfig.label})</span>
                        {aiThinking && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-medium uppercase text-emerald-300">
                            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                            думает
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-white/50 sm:text-xs">
                        {opponentLabel} · ~{1000 + difficultyConfig.depth * 150}
                      </div>
                    </div>
                  </div>
                  <div className="w-32 sm:w-44">
                    <Clock
                      ms={playerColor === "w" ? clock.blackMs : clock.whiteMs}
                      active={clock.active === (playerColor === "w" ? "b" : "w")}
                      label={opponentLabel}
                    />
                  </div>
                </div>
                <CapturedPieces
                  pieces={playerColor === "w" ? chess.capturedByBlack : chess.capturedByWhite}
                  color={playerColor === "w" ? "w" : "b"}
                />
              </div>

              {/* Mobile horizontal eval bar */}
              <div className="lg:hidden">
                <div className="flex h-3 w-full overflow-hidden rounded">
                  <div
                    className="bg-white"
                    style={{
                      width: `${
                        evalMate != null
                          ? evalMate > 0
                            ? 100
                            : 0
                          : Math.round(100 / (1 + Math.exp(-((evalCp ?? 0) / 100) / 2.5)))
                      }%`,
                    }}
                  />
                  <div className="flex-1 bg-neutral-800" />
                </div>
              </div>

              <Board
                fen={chess.fen}
                orientation={playerColor}
                lastMove={chess.lastMove}
                kingInCheckSquare={chess.kingSquare}
                isInteractive={isPlayerTurn}
                legalMovesFrom={chess.legalMovesFrom}
                pieceAt={chess.pieceAt}
                onMove={performMove}
              />

              {/* Player */}
              <div className="flex flex-col gap-2">
                <CapturedPieces
                  pieces={playerColor === "w" ? chess.capturedByWhite : chess.capturedByBlack}
                  color={playerColor === "w" ? "b" : "w"}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-base font-semibold uppercase sm:h-10 sm:w-10 sm:text-lg">
                      {profile ? profile.username[0] : "🧑"}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold sm:text-sm">{playerName}</div>
                      <div className="text-[11px] text-white/50 sm:text-xs">
                        {playerLabel} · {playerRating}
                      </div>
                    </div>
                  </div>
                  <div className="w-32 sm:w-44">
                    <Clock
                      ms={playerColor === "w" ? clock.whiteMs : clock.blackMs}
                      active={clock.active === playerColor}
                      label={playerLabel}
                    />
                  </div>
                </div>
              </div>

              {drawNotice && (
                <div className="rounded-md border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                  {drawNotice}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleOfferDraw}
                  disabled={chess.isGameOver}
                  className="flex-1 rounded-md border border-white/20 bg-white/5 px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Предложить ничью
                </button>
                <button
                  onClick={handleResign}
                  disabled={chess.isGameOver}
                  className="flex-1 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Сдаться
                </button>
                <button
                  onClick={() => setSetupOpen(true)}
                  title="Новая игра"
                  className="rounded-md border border-white/20 bg-white/5 px-3 py-2.5 text-sm text-white transition-colors hover:bg-white/10"
                >
                  ⟲
                </button>
              </div>

              {/* Mobile move history */}
              <details className="rounded-lg border border-white/10 bg-white/5 lg:hidden">
                <summary className="cursor-pointer px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  Ходы ({chess.history.length})
                </summary>
                <div className="max-h-72 overflow-y-auto">
                  <MoveHistory history={chess.history} />
                </div>
              </details>
            </div>

            {/* Desktop history */}
            <div className="hidden h-[640px] lg:block">
              <MoveHistory history={chess.history} />
            </div>
          </div>
        )}
      </div>

      <GameSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        onStart={handleStart}
        initial={settings ?? undefined}
      />

      <GameResultModal
        open={resultOpen}
        onClose={() => setResultOpen(false)}
        result={chess.result}
        playerColor={playerColor}
        onPlayAgain={handlePlayAgain}
        gameId={savedGameId}
        onAnalyze={
          // Guests (not logged in) don't get a saved game → analysis disabled.
          savedGameId
            ? undefined
            : () => {
                setDrawNotice("Войдите в аккаунт, чтобы сохранять и анализировать партии");
                setResultOpen(false);
              }
        }
      />
    </AppShell>
  );
}
