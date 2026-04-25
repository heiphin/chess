/**
 * Lichess masters opening book lookup.
 *
 * The endpoint returns, for a given FEN: which moves master-level players
 * have continued with from that position, plus the recognized opening name
 * (e.g., "Sicilian Defense: Najdorf Variation"). Free, public, supports CORS.
 *
 * https://explorer.lichess.ovh/masters?fen=...
 */

export interface OpeningInfo {
  eco: string;
  name: string;
}

export interface OpeningBookEntry {
  /** UCI moves played from this position in the masters database. */
  bookUcis: Set<string>;
  /** Recognized opening at this position, if any. */
  opening: OpeningInfo | null;
}

interface ExplorerResponse {
  moves?: Array<{ uci?: string }>;
  opening?: { eco?: string; name?: string } | null;
}

/** Module-level cache. Same FEN won't hit the network twice in a session. */
const cache = new Map<string, OpeningBookEntry | null>();

const BASE_URL = "https://explorer.lichess.ovh/masters";

export async function fetchOpeningBook(
  fen: string,
  signal?: AbortSignal
): Promise<OpeningBookEntry | null> {
  if (cache.has(fen)) return cache.get(fen) ?? null;

  const url = new URL(BASE_URL);
  url.searchParams.set("fen", fen);
  url.searchParams.set("topGames", "0");
  url.searchParams.set("moves", "20");

  try {
    const res = await fetch(url.toString(), { signal });
    if (!res.ok) {
      // 429 / 5xx — cache the failure briefly so we don't retry-storm.
      cache.set(fen, null);
      return null;
    }
    const data = (await res.json()) as ExplorerResponse;
    const ucis = (data.moves ?? [])
      .map((m) => m.uci)
      .filter((u): u is string => typeof u === "string" && u.length > 0);
    const entry: OpeningBookEntry = {
      bookUcis: new Set(ucis),
      opening:
        data.opening && data.opening.name
          ? {
              eco: String(data.opening.eco ?? ""),
              name: String(data.opening.name),
            }
          : null,
    };
    cache.set(fen, entry);
    return entry;
  } catch {
    // Network/abort error — don't cache (a retry next time may succeed).
    return null;
  }
}

/**
 * Probe the opening book for the first `maxDepth` positions of the game.
 * Returns an array of length = fens.length where index i corresponds to fen i;
 * positions beyond maxDepth (or after we leave book) are null.
 *
 * Stops early once we hit two consecutive positions with no book moves —
 * the game has clearly left theory and there's no point asking further.
 */
export async function fetchOpeningBookForGame(
  fens: string[],
  maxDepth = 24,
  signal?: AbortSignal
): Promise<(OpeningBookEntry | null)[]> {
  const limit = Math.min(maxDepth, fens.length);
  const entries: (OpeningBookEntry | null)[] = new Array(fens.length).fill(null);

  const BATCH = 4;
  let consecutiveEmpty = 0;
  for (let i = 0; i < limit; i += BATCH) {
    if (signal?.aborted) break;
    const slice = fens.slice(i, Math.min(i + BATCH, limit));
    const results = await Promise.all(
      slice.map((fen) => fetchOpeningBook(fen, signal))
    );
    for (let j = 0; j < results.length; j++) {
      entries[i + j] = results[j];
      const e = results[j];
      if (!e || e.bookUcis.size === 0) {
        consecutiveEmpty += 1;
      } else {
        consecutiveEmpty = 0;
      }
    }
    // Past the opening, two empty positions in a row mean we're out of book.
    if (i + BATCH > 6 && consecutiveEmpty >= 2) break;
  }

  return entries;
}

/** Pick the most specific opening name from a sequence of entries. */
export function deepestOpening(
  entries: (OpeningBookEntry | null)[]
): OpeningInfo | null {
  let opening: OpeningInfo | null = null;
  for (const e of entries) {
    if (e?.opening) opening = e.opening;
  }
  return opening;
}
