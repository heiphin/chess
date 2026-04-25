import type { ChessColor } from "@/types/chess";
import type {
  Classification,
  EvalScore,
  GameAnalysis,
  MoveAnalysis,
  SideStats,
} from "@/types/analysis";

/** Mate scores get flattened to ±MATE_CP for graphing/comparison. The constant
 *  is large enough to dominate any realistic cp eval but bounded so averages
 *  don't explode. */
const MATE_CP = 10_000;
/** Max cp swing we count toward cpLoss — keeps a single missed mate from
 *  tanking the entire game's accuracy. */
const CP_LOSS_CAP = 1000;

/** Convert an engine score (which is ALWAYS reported from side-to-move's
 *  perspective per UCI spec) into a number in white's perspective. Mate is
 *  flattened to a large cp value preserving sign and mate distance. */
export function whiteCpFromEngine(
  e: EvalScore | null | undefined,
  sideToMove: ChessColor
): number {
  if (!e) return 0;
  const cp = scoreToCp(e);
  return sideToMove === "w" ? cp : -cp;
}

/** White-perspective EvalScore (preserves cp/mate distinction). */
export function whiteScoreFromEngine(
  e: EvalScore | null | undefined,
  sideToMove: ChessColor
): EvalScore {
  if (!e) return { cp: 0 };
  if (e.mate != null) {
    return { mate: sideToMove === "w" ? e.mate : -e.mate };
  }
  return { cp: sideToMove === "w" ? (e.cp ?? 0) : -(e.cp ?? 0) };
}

/** Flatten an EvalScore (already in some perspective) to a single cp number. */
export function scoreToCp(e: EvalScore): number {
  if (e.mate != null) {
    const sign = e.mate >= 0 ? 1 : -1;
    return sign * (MATE_CP - Math.abs(e.mate) * 100);
  }
  return e.cp ?? 0;
}

export function moverPerspectiveCp(whiteCp: number, mover: ChessColor): number {
  return mover === "w" ? whiteCp : -whiteCp;
}

/**
 * Classify a move.
 *
 * If the move is in the masters opening book → "book", regardless of what
 * Stockfish thinks. Theory is theory.
 *
 * Otherwise we drive classification off WIN-PERCENTAGE LOSS for the side
 * that just moved — not raw centipawn delta vs. the engine's pick.
 *
 * Why: the cp-vs-best metric falsely flags moves that *improved* the mover's
 * own position as inaccuracies whenever the engine had something even
 * better. (E.g., if a player swung the eval from -0.5 to +0.4 in their
 * favor, that's a strong move; the engine finding +1.2 doesn't change that.)
 * WP loss treats improving moves as zero-loss → "good" or "best".
 */
export function classify(
  wpLoss: number,
  isBest: boolean,
  isBook: boolean
): Classification {
  if (isBook) return "book";
  if (isBest) return "best";
  if (wpLoss >= 20) return "blunder";
  if (wpLoss >= 10) return "mistake";
  if (wpLoss >= 5) return "inaccuracy";
  return "good";
}

/** Lichess-style win-probability for a side that is to move, given the
 *  evaluation in centipawns from THAT side's perspective. */
export function winPct(cpFromMover: number): number {
  const clamped = Math.max(-MATE_CP, Math.min(MATE_CP, cpFromMover));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/** Per-move accuracy [0..100] using lichess's exponential model. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

/** cpLoss is computed from the mover's perspective: how many centipawns did
 *  they give up vs. playing the engine's best move? Used for display only. */
export function cpLossForMover(
  mover: ChessColor,
  bestEvalWhite: EvalScore,
  playedEvalWhite: EvalScore
): number {
  const bestCp = scoreToCp(bestEvalWhite);
  const playedCp = scoreToCp(playedEvalWhite);
  const fromMover =
    mover === "w" ? bestCp - playedCp : playedCp - bestCp;
  return Math.max(0, Math.min(CP_LOSS_CAP, fromMover));
}

/** Win-percentage drop from the mover's perspective. Zero if the mover's
 *  win chances stayed the same or improved. Drives classification. */
export function wpLossForMover(
  mover: ChessColor,
  evalBeforeWhite: EvalScore,
  evalAfterWhite: EvalScore
): number {
  const before = winPct(moverPerspectiveCp(scoreToCp(evalBeforeWhite), mover));
  const after = winPct(moverPerspectiveCp(scoreToCp(evalAfterWhite), mover));
  return Math.max(0, before - after);
}

export function sideStats(moves: MoveAnalysis[], color: ChessColor): SideStats {
  const own = moves.filter((m) => m.color === color);
  const counts = {
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    book: 0,
  };
  let cpLossSum = 0;
  let accSum = 0;
  let analyzedCount = 0;

  for (const m of own) {
    counts[m.classification] += 1;
    // Book moves aren't analyzed — exclude from accuracy / avg cp loss.
    if (m.classification === "book") continue;
    analyzedCount += 1;
    cpLossSum += m.cpLoss;
    const before = winPct(
      moverPerspectiveCp(scoreToCp(m.evalBefore), color)
    );
    const after = winPct(moverPerspectiveCp(scoreToCp(m.evalAfter), color));
    accSum += moveAccuracy(before, after);
  }

  return {
    ...counts,
    accuracy: analyzedCount === 0 ? 100 : Math.round(accSum / analyzedCount),
    avgCpLoss: analyzedCount === 0 ? 0 : Math.round(cpLossSum / analyzedCount),
  };
}

/**
 * Bring a cached `GameAnalysis` up to the current classification rules
 * (book lookup, WP-based thresholds, refreshed stats). Idempotent.
 *
 * Book status is read from `m.isBook` if present, otherwise from a legacy
 * fallback (records created before book lookup existed marked ply 1 as book).
 * To enrich a legacy record with real book data, call `enrichWithBook`
 * after fetching from Lichess.
 */
export function migrateAnalysis(a: GameAnalysis): GameAnalysis {
  const fixedMoves: MoveAnalysis[] = a.moves.map((m) => {
    const wpLoss = wpLossForMover(m.color, m.evalBefore, m.evalAfter);
    const isBest = !!m.bestUci && m.bestUci === m.uci;
    const isBook =
      typeof m.isBook === "boolean"
        ? m.isBook
        : // Legacy records: previously we tagged ply 1 as book by rule.
          m.classification === "book" || m.ply === 1;
    return {
      ...m,
      wpLoss,
      isBook,
      classification: classify(wpLoss, isBest, isBook),
    };
  });
  return {
    ...a,
    opening: a.opening ?? null,
    moves: fixedMoves,
    white: sideStats(fixedMoves, "w"),
    black: sideStats(fixedMoves, "b"),
  };
}

/**
 * Patch an existing analysis with masters-book data: marks each move whose
 * UCI appears in the book entry for its starting position as `isBook = true`,
 * fills in the deepest recognized opening, and re-runs classification +
 * stats. Cheap — no engine work needed.
 */
export function enrichWithBook(
  a: GameAnalysis,
  bookEntries: Array<{ bookUcis: Set<string> } | null>,
  opening: { eco: string; name: string } | null
): GameAnalysis {
  const fixedMoves: MoveAnalysis[] = a.moves.map((m, k) => {
    const entry = bookEntries[k];
    const isBook = !!entry?.bookUcis.has(m.uci);
    const isBest = !!m.bestUci && m.bestUci === m.uci;
    const wpLoss =
      typeof m.wpLoss === "number"
        ? m.wpLoss
        : wpLossForMover(m.color, m.evalBefore, m.evalAfter);
    return {
      ...m,
      wpLoss,
      isBook,
      classification: classify(wpLoss, isBest, isBook),
    };
  });
  return {
    ...a,
    opening,
    moves: fixedMoves,
    white: sideStats(fixedMoves, "w"),
    black: sideStats(fixedMoves, "b"),
  };
}

export const CLASSIFICATION_META: Record<
  Classification,
  { label: string; icon: string; color: string; tone: string }
> = {
  book: {
    label: "Теория",
    icon: "📖",
    color: "#a78bfa",
    tone: "text-violet-300 bg-violet-500/15 border-violet-400/40",
  },
  best: {
    label: "Лучший ход",
    icon: "⭐",
    color: "#60a5fa",
    tone: "text-blue-300 bg-blue-500/15 border-blue-400/40",
  },
  good: {
    label: "Хороший ход",
    icon: "✓",
    color: "#10b981",
    tone: "text-emerald-300 bg-emerald-500/15 border-emerald-400/40",
  },
  inaccuracy: {
    label: "Неточность",
    icon: "?!",
    color: "#facc15",
    tone: "text-yellow-300 bg-yellow-500/15 border-yellow-400/40",
  },
  mistake: {
    label: "Ошибка",
    icon: "?",
    color: "#fb923c",
    tone: "text-orange-300 bg-orange-500/15 border-orange-400/40",
  },
  blunder: {
    label: "Зевок",
    icon: "??",
    color: "#ef4444",
    tone: "text-red-300 bg-red-500/15 border-red-400/40",
  },
};

export function buildMoveMessage(m: MoveAnalysis): string {
  switch (m.classification) {
    case "book":
      return "Теоретический ход — типичное начало партии";
    case "best":
      return "Лучший ход в позиции ⭐";
    case "good":
      return "Сильный ход!";
    case "inaccuracy":
      return `Не лучший выбор. Точнее было ${m.bestSan}`;
    case "mistake":
      return `Ошибка. Stockfish рекомендовал ${m.bestSan}`;
    case "blunder":
      return `Серьёзная ошибка. Stockfish рекомендовал ${m.bestSan}, это сохраняло преимущество`;
  }
}

/** UI-friendly eval label like "+1.2" or "+M3" / "-M5". */
export function formatEval(e: EvalScore | null | undefined): string {
  if (!e) return "0.0";
  if (e.mate != null) {
    const sign = e.mate >= 0 ? "+" : "-";
    return `${sign}M${Math.abs(e.mate)}`;
  }
  const cp = e.cp ?? 0;
  const pawns = cp / 100;
  return (pawns >= 0 ? "+" : "") + pawns.toFixed(1);
}
