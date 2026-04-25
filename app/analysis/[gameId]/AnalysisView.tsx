"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "@/components/chess/Board";
import EvalBar from "@/components/chess/EvalBar";
import { createClient } from "@/lib/supabase/client";
import { useStockfish } from "@/hooks/useStockfish";
import { useGameAnalysis } from "@/hooks/useGameAnalysis";
import {
  CLASSIFICATION_META,
  buildMoveMessage,
  formatEval,
  migrateAnalysis,
} from "@/lib/analysis";
import type { GameAnalysis, MoveAnalysis } from "@/types/analysis";
import type { ChessColor } from "@/types/chess";
import { cn } from "@/lib/utils";
import EvalGraph from "./EvalGraph";

interface AnalysisViewProps {
  gameId: string;
  pgn: string;
  whiteUsername: string;
  blackUsername: string;
  whiteId: string | null;
  blackId: string | null;
  currentUserId: string;
  cached: GameAnalysis | null;
  winner: string | null;
  reason: string;
  timeControl: string;
  mode: string;
}

const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function AnalysisView(props: AnalysisViewProps) {
  const {
    gameId,
    pgn,
    whiteUsername,
    blackUsername,
    whiteId,
    blackId,
    currentUserId,
    cached,
  } = props;

  const supabase = createClient();
  const engine = useStockfish();

  // Orientation: viewer's side if they played, else white.
  const viewerColor: ChessColor =
    blackId === currentUserId && whiteId !== currentUserId ? "b" : "w";

  // Apply current classification rules to any previously-cached analysis so
  // older saved records pick up the new "book" tag and WP-based thresholds
  // without re-running the engine.
  const adjustedCached = useMemo(
    () => (cached ? migrateAnalysis(cached) : null),
    [cached]
  );

  const { status, progress, total, analysis, error } = useGameAnalysis({
    pgn,
    depth: 15,
    cached: adjustedCached,
    engine,
  });

  // Persist computed analysis once per page load.
  const savedRef = useRef(false);
  useEffect(() => {
    if (!analysis || cached) return;
    if (status !== "done") return;
    if (savedRef.current) return;
    savedRef.current = true;
    supabase
      .from("games")
      // Json is the structural shape; GameAnalysis is a JSON-serializable object.
      .update({ analysis: analysis as never })
      .eq("id", gameId)
      .then(({ error: e }) => {
        if (e) console.error("[analysis] save failed", e);
      });
  }, [analysis, cached, status, supabase, gameId]);

  // Selected ply: 0 = starting, 1..N = after move k.
  const [selectedPly, setSelectedPly] = useState(0);
  const [showBefore, setShowBefore] = useState(false);

  // Default to the final move once analysis is ready.
  const defaultedRef = useRef(false);
  useEffect(() => {
    if (!analysis || defaultedRef.current) return;
    defaultedRef.current = true;
    setSelectedPly(analysis.moves.length);
  }, [analysis]);

  // Centralized navigation: any ply change resets the "show-before" toggle.
  const goToPly = useCallback((ply: number) => {
    setSelectedPly(ply);
    setShowBefore(false);
  }, []);

  // Keyboard nav: ←/→ between plies, Home/End to ends.
  useEffect(() => {
    if (!analysis) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "ArrowLeft") {
        goToPly(Math.max(0, selectedPly - 1));
        e.preventDefault();
      } else if (e.key === "ArrowRight") {
        goToPly(Math.min(analysis.moves.length, selectedPly + 1));
        e.preventDefault();
      } else if (e.key === "Home") {
        goToPly(0);
        e.preventDefault();
      } else if (e.key === "End") {
        goToPly(analysis.moves.length);
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [analysis, selectedPly, goToPly]);

  const detail: MoveAnalysis | null =
    analysis && selectedPly > 0 ? analysis.moves[selectedPly - 1] : null;

  // Compute board state for current view.
  const boardView = useMemo(() => {
    if (!analysis) {
      return {
        fen: STARTING_FEN,
        evalNow: { cp: 0 } as { cp?: number; mate?: number },
        lastMove: null as { from: Square; to: Square } | null,
        arrows: [] as { startSquare: string; endSquare: string; color: string }[],
      };
    }
    if (selectedPly === 0) {
      return {
        fen: STARTING_FEN,
        evalNow: analysis.startEval,
        lastMove: null,
        arrows: [],
      };
    }
    const move = analysis.moves[selectedPly - 1];
    if (showBefore) {
      // Show position BEFORE the played move with both arrows.
      const arrows: { startSquare: string; endSquare: string; color: string }[] = [];
      const playedFrom = move.uci.slice(0, 2);
      const playedTo = move.uci.slice(2, 4);
      arrows.push({
        startSquare: playedFrom,
        endSquare: playedTo,
        color: "rgba(180, 180, 180, 0.55)",
      });
      if (move.bestUci && move.bestUci !== move.uci) {
        const bestFrom = move.bestUci.slice(0, 2);
        const bestTo = move.bestUci.slice(2, 4);
        arrows.push({
          startSquare: bestFrom,
          endSquare: bestTo,
          color: CLASSIFICATION_META.best.color,
        });
      }
      return {
        fen: move.fenBefore,
        evalNow: move.evalBefore,
        lastMove: null,
        arrows,
      };
    }
    return {
      fen: move.fenAfter,
      evalNow: move.evalAfter,
      lastMove: {
        from: move.uci.slice(0, 2) as Square,
        to: move.uci.slice(2, 4) as Square,
      },
      arrows: [],
    };
  }, [analysis, selectedPly, showBefore]);

  // chess.js view of the current position — for legal-moves and king-in-check rendering.
  const chessProbe = useMemo(() => new Chess(boardView.fen), [boardView.fen]);
  const inCheck = chessProbe.inCheck();
  const kingSquare = inCheck ? findKingSquare(chessProbe, chessProbe.turn() as ChessColor) : null;

  // Whole-game eval array for graph
  const graphEvals = useMemo(() => {
    if (!analysis) return [];
    const arr = [analysis.startEval, ...analysis.moves.map((m) => m.evalAfter)];
    return arr;
  }, [analysis]);

  const graphClassifications = useMemo(
    () => (analysis ? analysis.moves.map((m) => m.classification) : []),
    [analysis]
  );

  const evalGraphNode = analysis ? (
    <EvalGraph
      evals={graphEvals}
      classifications={graphClassifications}
      selectedPly={selectedPly}
      onSelect={goToPly}
    />
  ) : null;

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
      {/* Progress while running */}
      {status === "running" && (
        <ProgressPanel progress={progress} total={total} />
      )}

      {status === "error" && (
        <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-3 text-sm text-red-300">
          {error ?? "Не удалось проанализировать партию"}
        </div>
      )}

      {!engine.ready && status !== "done" && status !== "error" && (
        <div className="mb-4 rounded-md border border-amber-400/30 bg-amber-500/10 px-3 py-3 text-sm text-amber-200">
          Загружаем движок Stockfish…
        </div>
      )}

      {/* Main grid */}
      <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)_320px] lg:gap-6">
        {/* Eval bar */}
        <div className="hidden lg:block">
          <div className="h-[640px]">
            <EvalBar
              cp={boardView.evalNow.cp}
              mate={boardView.evalNow.mate ?? null}
              orientation={viewerColor}
            />
          </div>
        </div>

        {/* Board column */}
        <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
          {/* Top side label */}
          <SideLabel
            color={viewerColor === "w" ? "b" : "w"}
            username={viewerColor === "w" ? blackUsername : whiteUsername}
            stats={
              analysis
                ? viewerColor === "w"
                  ? analysis.black
                  : analysis.white
                : null
            }
          />

          {/* Move detail panel — ABOVE the board */}
          {detail && (
            <MoveDetailPanel
              move={detail}
              showBefore={showBefore}
              onToggleBefore={() => setShowBefore((s) => !s)}
            />
          )}

          {/* Mobile inline eval bar */}
          <div className="lg:hidden">
            <MobileEvalBar evalNow={boardView.evalNow} />
          </div>

          <Board
            fen={boardView.fen}
            orientation={viewerColor}
            lastMove={boardView.lastMove}
            kingInCheckSquare={kingSquare}
            isInteractive={false}
            legalMovesFrom={() => []}
            pieceAt={(sq) => {
              const p = chessProbe.get(sq);
              if (!p) return null;
              return { type: p.type, color: p.color as ChessColor };
            }}
            onMove={() => false}
            arrows={boardView.arrows}
          />

          <SideLabel
            color={viewerColor}
            username={viewerColor === "w" ? whiteUsername : blackUsername}
            stats={
              analysis
                ? viewerColor === "w"
                  ? analysis.white
                  : analysis.black
                : null
            }
          />

          {/* Nav controls */}
          <div className="flex items-center justify-between gap-2">
            <NavButton
              disabled={!analysis || selectedPly === 0}
              onClick={() => goToPly(0)}
              title="К началу (Home)"
            >
              ⏮
            </NavButton>
            <NavButton
              disabled={!analysis || selectedPly === 0}
              onClick={() => goToPly(Math.max(0, selectedPly - 1))}
              title="Назад (←)"
            >
              ◀
            </NavButton>
            <div className="flex-1 text-center text-sm text-white/60">
              {analysis
                ? `Ход ${selectedPly} / ${analysis.moves.length}`
                : "—"}
            </div>
            <NavButton
              disabled={!analysis || selectedPly >= (analysis?.moves.length ?? 0)}
              onClick={() =>
                goToPly(Math.min(analysis?.moves.length ?? 0, selectedPly + 1))
              }
              title="Вперёд (→)"
            >
              ▶
            </NavButton>
            <NavButton
              disabled={!analysis || selectedPly >= (analysis?.moves.length ?? 0)}
              onClick={() => goToPly(analysis?.moves.length ?? 0)}
              title="К концу (End)"
            >
              ⏭
            </NavButton>
          </div>
        </div>

        {/* Move history (with eval graph on top) — desktop */}
        <div className="hidden lg:block">
          <MoveList
            moves={analysis?.moves ?? []}
            selectedPly={selectedPly}
            onSelect={goToPly}
            graph={evalGraphNode}
            opening={analysis?.opening ?? null}
          />
        </div>
      </div>

      {/* Mobile: history collapsible (graph stacks at top of MoveList) */}
      <details className="mt-4 lg:hidden" open>
        <summary className="cursor-pointer rounded-md border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60">
          Ходы ({analysis?.moves.length ?? 0})
        </summary>
        <div className="mt-2">
          <MoveList
            moves={analysis?.moves ?? []}
            selectedPly={selectedPly}
            onSelect={goToPly}
            graph={evalGraphNode}
            opening={analysis?.opening ?? null}
          />
        </div>
      </details>

      {/* Stats — BELOW the board */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <PlayerStatsCard
          color="w"
          username={whiteUsername}
          stats={analysis?.white ?? null}
        />
        <PlayerStatsCard
          color="b"
          username={blackUsername}
          stats={analysis?.black ?? null}
        />
      </div>
    </div>
  );
}

// ===================== Subcomponents =====================

function ProgressPanel({ progress, total }: { progress: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((progress / total) * 100);
  return (
    <div className="mt-4 rounded-lg border border-white/10 bg-white/5 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-white">
          Анализируем партию (depth 15)…
        </span>
        <span className="font-mono tabular-nums text-white/70">
          {progress} / {total} · {pct}%
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-emerald-500 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-white/50">
        Stockfish считает каждую позицию в Web Worker. Это занимает несколько
        секунд для коротких партий и до минуты для длинных.
      </p>
    </div>
  );
}

import type { SideStats } from "@/types/analysis";

function PlayerStatsCard({
  color,
  username,
  stats,
}: {
  color: ChessColor;
  username: string;
  stats: SideStats | null;
}) {
  const accent =
    color === "w"
      ? "border-white/30 bg-gradient-to-br from-white/15 to-white/[0.04]"
      : "border-white/10 bg-gradient-to-br from-neutral-900 to-neutral-950";
  return (
    <div className={cn("rounded-xl border p-4", accent)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{color === "w" ? "♔" : "♚"}</span>
          <div className="font-semibold">{username}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-white/50">
            Accuracy
          </div>
          <div className="text-2xl font-bold tabular-nums">
            {stats ? `${stats.accuracy}%` : "—"}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center sm:grid-cols-6">
        <CountChip k="book" value={stats?.book ?? 0} />
        <CountChip k="best" value={stats?.best ?? 0} />
        <CountChip k="good" value={stats?.good ?? 0} />
        <CountChip k="inaccuracy" value={stats?.inaccuracy ?? 0} />
        <CountChip k="mistake" value={stats?.mistake ?? 0} />
        <CountChip k="blunder" value={stats?.blunder ?? 0} />
      </div>
    </div>
  );
}

function CountChip({
  k,
  value,
}: {
  k: keyof typeof CLASSIFICATION_META;
  value: number;
}) {
  const meta = CLASSIFICATION_META[k];
  return (
    <div className={cn("rounded-md border px-1 py-1.5", meta.tone)}>
      <div className="text-base font-bold tabular-nums leading-none">
        {value}
      </div>
      <div className="mt-1 text-[9px] uppercase tracking-wider opacity-80">
        {meta.label}
      </div>
    </div>
  );
}

function SideLabel({
  color,
  username,
  stats,
}: {
  color: ChessColor;
  username: string;
  stats: SideStats | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="text-lg leading-none">{color === "w" ? "♔" : "♚"}</span>
        <span className="text-sm font-semibold">{username}</span>
      </div>
      {stats && (
        <span className="text-xs text-white/60">
          Acc <span className="font-bold tabular-nums text-white/90">{stats.accuracy}%</span>
        </span>
      )}
    </div>
  );
}

function MoveList({
  moves,
  selectedPly,
  onSelect,
  graph,
  opening,
}: {
  moves: MoveAnalysis[];
  selectedPly: number;
  onSelect: (ply: number) => void;
  graph?: React.ReactNode;
  opening?: { eco: string; name: string } | null;
}) {
  const itemRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  useEffect(() => {
    const el = itemRefs.current[selectedPly];
    if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedPly]);

  const pairs: Array<{ index: number; white?: MoveAnalysis; black?: MoveAnalysis }> =
    [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      index: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  return (
    <div className="flex h-full max-h-[640px] flex-col rounded-lg border border-white/10 bg-white/5">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60">
        <span>Ходы</span>
        {opening && (
          <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-violet-200">
            <span aria-hidden>📖</span>
            <span className="truncate">{opening.name}</span>
            {opening.eco && (
              <span className="font-mono text-violet-300/70">
                · {opening.eco}
              </span>
            )}
          </span>
        )}
      </div>
      {graph && (
        <div className="border-b border-white/10 p-2">{graph}</div>
      )}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {pairs.length === 0 ? (
          <div className="px-2 py-4 text-sm text-white/40">
            {moves.length === 0 ? "Партия без ходов" : "—"}
          </div>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {pairs.map(({ index, white, black }) => (
                <tr key={index}>
                  <td className="w-10 py-0.5 pl-2 pr-1 text-right font-mono text-white/40">
                    {index}.
                  </td>
                  <td className="py-0.5 pr-1">
                    {white && (
                      <MoveButton
                        move={white}
                        selected={selectedPly === white.ply}
                        onClick={() => onSelect(white.ply)}
                        registerRef={(el) => (itemRefs.current[white.ply] = el)}
                      />
                    )}
                  </td>
                  <td className="py-0.5 pr-2">
                    {black && (
                      <MoveButton
                        move={black}
                        selected={selectedPly === black.ply}
                        onClick={() => onSelect(black.ply)}
                        registerRef={(el) => (itemRefs.current[black.ply] = el)}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function MoveButton({
  move,
  selected,
  onClick,
  registerRef,
}: {
  move: MoveAnalysis;
  selected: boolean;
  onClick: () => void;
  registerRef: (el: HTMLButtonElement | null) => void;
}) {
  const meta = CLASSIFICATION_META[move.classification];
  return (
    <button
      ref={registerRef}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-1 rounded-sm px-2 py-1 text-left text-sm font-medium transition-colors",
        selected ? "bg-emerald-500/25 text-white" : "text-white/85 hover:bg-white/5"
      )}
    >
      <span>{move.san}</span>
      <span
        className="ml-auto text-[10px] font-bold tabular-nums"
        style={{ color: meta.color }}
        title={meta.label}
      >
        {meta.icon}
      </span>
    </button>
  );
}

function NavButton({
  children,
  disabled,
  onClick,
  title,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md border text-sm transition-colors",
        disabled
          ? "border-white/5 bg-white/[0.02] text-white/30"
          : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
      )}
    >
      {children}
    </button>
  );
}

function MoveDetailPanel({
  move,
  showBefore,
  onToggleBefore,
}: {
  move: MoveAnalysis;
  showBefore: boolean;
  onToggleBefore: () => void;
}) {
  const meta = CLASSIFICATION_META[move.classification];
  const message = buildMoveMessage(move);
  const isBookOrBest =
    move.classification === "book" || move.classification === "best";
  const canToggle = !isBookOrBest && move.bestUci.length > 0;
  const moverLabel = move.color === "w" ? "белых" : "чёрных";
  return (
    <div className={cn("rounded-lg border p-3", meta.tone)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg leading-none" aria-hidden>
            {meta.icon}
          </span>
          <span className="font-semibold">{meta.label}</span>
          <span className="text-sm text-white/60">·</span>
          <span className="font-mono text-sm text-white/80">
            {move.color === "w" ? "Белые" : "Чёрные"}: {move.san}
          </span>
        </div>
        {canToggle && (
          <button
            onClick={onToggleBefore}
            className="rounded-md border border-white/20 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 hover:bg-white/10"
          >
            {showBefore ? "Позиция после хода" : "Что было лучше?"}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-sm text-white/85">{message}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/60">
        <span>
          Оценка до:{" "}
          <span className="font-mono font-semibold text-white">
            {formatEval(move.evalBefore)}
          </span>
        </span>
        <span>
          Оценка после:{" "}
          <span className="font-mono font-semibold text-white">
            {formatEval(move.evalAfter)}
          </span>
        </span>
        {!isBookOrBest && move.bestSan && (
          <span>
            Лучший:{" "}
            <span className="font-mono font-semibold text-white">
              {move.bestSan}
            </span>
          </span>
        )}
        {!isBookOrBest && move.cpLoss > 0 && (
          <span>
            Потеря для {moverLabel}:{" "}
            <span className="font-mono font-semibold text-white">
              {move.cpLoss}cp
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

function MobileEvalBar({
  evalNow,
}: {
  evalNow: { cp?: number; mate?: number };
}) {
  const cp = evalNow.cp ?? (evalNow.mate != null ? (evalNow.mate >= 0 ? 10000 : -10000) : 0);
  const pawns = Math.max(-10, Math.min(10, cp / 100));
  const whitePct = Math.round((1 / (1 + Math.exp(-pawns / 2.5))) * 100);
  return (
    <div className="flex h-3 w-full overflow-hidden rounded">
      <div className="bg-white" style={{ width: `${whitePct}%` }} />
      <div className="flex-1 bg-neutral-800" />
    </div>
  );
}

function findKingSquare(c: Chess, color: ChessColor): Square | null {
  const board = c.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f];
      if (sq && sq.type === "k" && sq.color === color) {
        const file = String.fromCharCode("a".charCodeAt(0) + f);
        const rank = 8 - r;
        return (file + rank) as Square;
      }
    }
  }
  return null;
}
