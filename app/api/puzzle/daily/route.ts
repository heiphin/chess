import { NextResponse } from "next/server";
import type { PuzzleData } from "@/types/puzzle";

// Cache the upstream call for 24h. Lichess only rotates this puzzle once a day,
// so per-user fetches don't add value and would just hammer their CDN.
export const revalidate = 86400;

interface LichessDaily {
  puzzle: {
    id: string;
    fen: string;
    solution: string[];
    themes: string[];
    rating: number;
    lastMove?: string | null;
  };
}

export async function GET() {
  try {
    const res = await fetch("https://lichess.org/api/puzzle/daily", {
      next: { revalidate: 86400 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `lichess returned ${res.status}` },
        { status: 502 }
      );
    }
    const data = (await res.json()) as LichessDaily;
    if (!data?.puzzle?.fen || !Array.isArray(data?.puzzle?.solution)) {
      return NextResponse.json(
        { error: "unexpected lichess payload" },
        { status: 502 }
      );
    }
    const out: PuzzleData = {
      id: data.puzzle.id,
      fen: data.puzzle.fen,
      solution: data.puzzle.solution,
      themes: data.puzzle.themes ?? [],
      rating: data.puzzle.rating ?? 0,
      lastMove: data.puzzle.lastMove ?? null,
      source: "daily",
    };
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "unknown" },
      { status: 502 }
    );
  }
}
