import type { ChessColor } from "@/types/chess";

export type Classification =
  | "best"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";

export interface EvalScore {
  cp?: number;
  mate?: number;
}

export interface MoveAnalysis {
  /** 1-indexed ply (full move number * 2 - 1 for white). */
  ply: number;
  san: string;
  uci: string;
  color: ChessColor;
  fenBefore: string;
  fenAfter: string;
  /** Eval at fenBefore, from white's perspective. Engine score for the position
   *  the mover was facing — equivalently the eval if mover plays the best move. */
  evalBefore: EvalScore;
  /** Eval at fenAfter (after the move was actually played), from white's perspective. */
  evalAfter: EvalScore;
  /** Engine's recommended move at fenBefore. */
  bestUci: string;
  bestSan: string;
  /** Centipawn loss vs the engine's best move (>= 0). Display only. */
  cpLoss: number;
  /** Win-percentage drop from the mover's perspective (>= 0). Drives
   *  classification: improving moves yield 0 here regardless of how much
   *  better the engine's pick would have been. */
  wpLoss: number;
  /** True if this exact move appears in the Lichess masters book at the
   *  position before the move. Forces classification to "book". */
  isBook: boolean;
  classification: Classification;
}

export interface SideStats {
  best: number;
  good: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  book: number;
  /** 0..100, lichess-style accuracy averaged over the side's moves
   *  (book moves are excluded). */
  accuracy: number;
  /** Mean centipawn loss across the side's non-book moves. */
  avgCpLoss: number;
}

export interface GameAnalysis {
  version: 1;
  depth: number;
  computedAt: string;
  /** Eval at the starting position, from white's perspective. */
  startEval: EvalScore;
  /** Deepest recognized opening for the game, if any. */
  opening: { eco: string; name: string } | null;
  moves: MoveAnalysis[];
  white: SideStats;
  black: SideStats;
}
