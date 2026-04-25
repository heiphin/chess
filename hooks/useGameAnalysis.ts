"use client";

import { useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import type { GameAnalysis, MoveAnalysis, SideStats } from "@/types/analysis";
import type { ChessColor } from "@/types/chess";
import {
  classify,
  cpLossForMover,
  enrichWithBook,
  sideStats,
  whiteScoreFromEngine,
  wpLossForMover,
} from "@/lib/analysis";
import {
  deepestOpening,
  fetchOpeningBookForGame,
  type OpeningBookEntry,
  type OpeningInfo,
} from "@/lib/openingBook";
import type { UseStockfishReturn } from "./useStockfish";

export interface UseGameAnalysisOptions {
  pgn: string;
  /** Stockfish depth per ply. Default 15. */
  depth?: number;
  /** Pre-computed analysis to short-circuit recomputation. */
  cached?: GameAnalysis | null;
  engine: UseStockfishReturn;
}

export type AnalysisStatus = "idle" | "running" | "done" | "error";

export interface UseGameAnalysisReturn {
  status: AnalysisStatus;
  progress: number;
  total: number;
  analysis: GameAnalysis | null;
  error: string | null;
}

/** Probe lichess for the opening book this many positions deep. Past 24 plies
 *  master games are extremely unlikely to be in book. */
const BOOK_PROBE_DEPTH = 24;

export function useGameAnalysis({
  pgn,
  depth = 15,
  cached,
  engine,
}: UseGameAnalysisOptions): UseGameAnalysisReturn {
  const [status, setStatus] = useState<AnalysisStatus>(cached ? "done" : "idle");
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(cached ?? null);
  const [error, setError] = useState<string | null>(null);

  // Pull engine into a ref so the run-effect doesn't re-fire each render.
  const engineRef = useRef(engine);
  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

  const startedRef = useRef(false);
  const enrichedRef = useRef(false);

  // ====================================================================
  // CACHED PATH: cheap book lookup + enrichment, no engine work.
  // ====================================================================
  useEffect(() => {
    if (!cached) return;
    if (enrichedRef.current) return;
    enrichedRef.current = true;

    let cancelled = false;
    (async () => {
      const fens = fensFromAnalysis(cached);
      if (fens.length === 0) return;
      const bookEntries = await fetchOpeningBookForGame(
        fens,
        BOOK_PROBE_DEPTH
      );
      if (cancelled) return;
      const opening = deepestOpening(bookEntries);
      const enriched = enrichWithBook(cached, bookEntries, opening);
      setAnalysis(enriched);
    })();

    return () => {
      cancelled = true;
    };
  }, [cached]);

  // ====================================================================
  // FRESH ANALYSIS PATH: book lookup runs in parallel with the engine pass.
  // ====================================================================
  useEffect(() => {
    if (cached) return;
    if (!engine.ready) return;
    if (engine.error) return;
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;

    (async () => {
      try {
        const replay = new Chess();
        try {
          replay.loadPgn(pgn);
        } catch {
          throw new Error("Не удалось загрузить PGN партии");
        }
        const verbose = replay.history({ verbose: true });

        if (verbose.length === 0) {
          if (cancelled) return;
          setTotal(0);
          setProgress(0);
          setAnalysis({
            version: 1,
            depth,
            computedAt: new Date().toISOString(),
            startEval: { cp: 0 },
            opening: null,
            moves: [],
            white: EMPTY_STATS,
            black: EMPTY_STATS,
          });
          setStatus("done");
          return;
        }

        const moves = verbose.map((m) => ({
          san: m.san,
          uci: m.from + m.to + (m.promotion ?? ""),
          color: m.color as ChessColor,
          from: m.from as Square,
          to: m.to as Square,
          promotion: m.promotion,
        }));

        // Build fens[0..N]: starting position + after each move.
        const fens: string[] = [];
        const board = new Chess();
        fens.push(board.fen());
        for (const m of moves) {
          board.move({ from: m.from, to: m.to, promotion: m.promotion });
          fens.push(board.fen());
        }

        setTotal(fens.length);
        setStatus("running");

        // Kick off the masters book lookup in parallel — by the time the
        // engine is done it'll usually already be resolved.
        const bookPromise: Promise<(OpeningBookEntry | null)[]> =
          fetchOpeningBookForGame(fens, BOOK_PROBE_DEPTH);

        const evals: ({ cp?: number; mate?: number } | null)[] = new Array(
          fens.length
        ).fill(null);
        const bests: string[] = new Array(fens.length).fill("");

        for (let i = 0; i < fens.length; i++) {
          if (cancelled) return;
          const fen = fens[i];
          const probe = new Chess(fen);
          if (probe.isCheckmate()) {
            evals[i] = { mate: 0 };
          } else if (
            probe.isStalemate() ||
            probe.isInsufficientMaterial() ||
            probe.isDraw()
          ) {
            evals[i] = { cp: 0 };
          } else {
            const res = await engineRef.current.requestAnalysis(fen, depth);
            if (cancelled) return;
            if (res) {
              evals[i] = { cp: res.cp, mate: res.mate };
              bests[i] = res.bestMove;
            } else {
              evals[i] = { cp: 0 };
            }
          }
          setProgress(i + 1);
        }

        const bookEntries = await bookPromise;
        if (cancelled) return;
        const opening: OpeningInfo | null = deepestOpening(bookEntries);

        // Engine scores are reported relative to the side to move at the FEN.
        // Normalize all to white's perspective for a single source of truth.
        const whiteEvals = fens.map((fen, i) =>
          whiteScoreFromEngine(evals[i], sideToMoveFromFen(fen))
        );

        const moveRecs: MoveAnalysis[] = moves.map((m, k) => {
          const fenBefore = fens[k];
          const fenAfter = fens[k + 1];
          const evalBefore = whiteEvals[k];
          const evalAfter = whiteEvals[k + 1];
          const bestUci = bests[k] ?? "";
          const isBest = bestUci !== "" && bestUci === m.uci;
          const isBook = !!bookEntries[k]?.bookUcis.has(m.uci);
          const cpLoss = isBest
            ? 0
            : cpLossForMover(m.color, evalBefore, evalAfter);
          const wpLoss = isBest
            ? 0
            : wpLossForMover(m.color, evalBefore, evalAfter);
          const bestSan = bestUci ? uciToSan(fenBefore, bestUci) : "";
          return {
            ply: k + 1,
            san: m.san,
            uci: m.uci,
            color: m.color,
            fenBefore,
            fenAfter,
            evalBefore,
            evalAfter,
            bestUci,
            bestSan,
            cpLoss,
            wpLoss,
            isBook,
            classification: classify(wpLoss, isBest, isBook),
          };
        });

        if (cancelled) return;
        const result: GameAnalysis = {
          version: 1,
          depth,
          computedAt: new Date().toISOString(),
          startEval: whiteEvals[0],
          opening,
          moves: moveRecs,
          white: sideStats(moveRecs, "w"),
          black: sideStats(moveRecs, "b"),
        };
        setAnalysis(result);
        setStatus("done");
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [engine.ready, engine.error, pgn, depth, cached]);

  // If the engine failed to start and we have no cached analysis, surface the
  // error directly without ever transitioning state inside the effect.
  const engineFailed = !!engine.error && !cached;
  return {
    status: engineFailed ? "error" : status,
    progress,
    total,
    analysis,
    error: engineFailed ? engine.error : error,
  };
}

const EMPTY_STATS: SideStats = {
  best: 0,
  good: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
  book: 0,
  accuracy: 100,
  avgCpLoss: 0,
};

function sideToMoveFromFen(fen: string): ChessColor {
  return fen.split(" ")[1] === "w" ? "w" : "b";
}

function uciToSan(fen: string, uci: string): string {
  try {
    const c = new Chess(fen);
    const move = c.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion:
        uci.length === 5 ? (uci[4] as "q" | "r" | "b" | "n") : undefined,
    });
    return move?.san ?? "";
  } catch {
    return "";
  }
}

/** Reconstruct the fen[0..N] sequence from a stored analysis. */
function fensFromAnalysis(a: GameAnalysis): string[] {
  if (a.moves.length === 0) return [];
  const fens: string[] = a.moves.map((m) => m.fenBefore);
  fens.push(a.moves[a.moves.length - 1].fenAfter);
  return fens;
}
