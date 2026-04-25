"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface EngineEval {
  cp?: number;
  mate?: number;
  depth: number;
}

export interface BestMoveResult {
  move: string;
  promotion?: string;
}

export interface AnalysisResult {
  /** Best move in UCI form, or empty string if engine returned `(none)`. */
  bestMove: string;
  promotion?: string;
  cp?: number;
  mate?: number;
  depth: number;
}

export interface UseStockfishReturn {
  ready: boolean;
  error: string | null;
  requestBestMove: (fen: string, depth: number) => Promise<BestMoveResult | null>;
  requestEval: (fen: string, depth?: number) => Promise<EngineEval | null>;
  requestAnalysis: (fen: string, depth: number) => Promise<AnalysisResult | null>;
  stop: () => void;
}

type Task =
  | {
      kind: "go";
      fen: string;
      depth: number;
      resolve: (v: BestMoveResult | null) => void;
    }
  | {
      kind: "eval";
      fen: string;
      depth: number;
      resolve: (v: EngineEval | null) => void;
    }
  | {
      kind: "analyze";
      fen: string;
      depth: number;
      resolve: (v: AnalysisResult | null) => void;
    };

/**
 * Loads stockfish.js as a Web Worker (the file lives in /public/stockfish.js
 * and is served same-origin). The Stockfish worker speaks UCI: we send raw
 * UCI command strings via postMessage, and it posts UCI lines back as strings.
 *
 * We serialize requests so the engine is only working on one search at a
 * time — otherwise a second `position`/`go` will overlap with the first
 * search and we'd attribute the wrong bestmove to the wrong caller.
 */
export function useStockfish(): UseStockfishReturn {
  const workerRef = useRef<Worker | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queueRef = useRef<Task[]>([]);
  const inFlightRef = useRef<Task | null>(null);
  const readyRef = useRef(false);

  // Per-search state we accumulate from `info` lines.
  const lastCpRef = useRef<number>(0);
  const lastMateRef = useRef<number | null>(null);
  const lastDepthRef = useRef<number>(0);

  const sendCommand = useCallback((cmd: string) => {
    workerRef.current?.postMessage(cmd);
  }, []);

  const startTask = useCallback(
    (task: Task) => {
      lastCpRef.current = 0;
      lastMateRef.current = null;
      lastDepthRef.current = 0;
      sendCommand("ucinewgame");
      sendCommand("position fen " + task.fen);
      sendCommand("go depth " + task.depth);
    },
    [sendCommand]
  );

  const sendNext = useCallback(() => {
    if (!workerRef.current || !readyRef.current) return;
    if (inFlightRef.current) return;
    const next = queueRef.current.shift();
    if (!next) return;
    inFlightRef.current = next;
    startTask(next);
  }, [startTask]);

  useEffect(() => {
    let cancelled = false;
    let worker: Worker;
    try {
      worker = new Worker("/stockfish.js");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError("Не удалось запустить Web Worker: " + msg);
      return;
    }
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent) => {
      if (cancelled) return;
      const line = typeof e.data === "string" ? e.data : "";
      if (!line) return;

      // Engine handshake.
      if (line === "uciok") {
        worker.postMessage("isready");
        return;
      }
      if (line === "readyok") {
        if (!readyRef.current) {
          readyRef.current = true;
          setReady(true);
          sendNext();
        }
        return;
      }

      // Search progress.
      if (line.startsWith("info")) {
        const depthMatch = line.match(/\bdepth (\d+)/);
        const cpMatch = line.match(/score cp (-?\d+)/);
        const mateMatch = line.match(/score mate (-?\d+)/);
        if (depthMatch) lastDepthRef.current = parseInt(depthMatch[1], 10);
        if (cpMatch) {
          lastCpRef.current = parseInt(cpMatch[1], 10);
          lastMateRef.current = null;
        }
        if (mateMatch) {
          lastMateRef.current = parseInt(mateMatch[1], 10);
        }
        return;
      }

      // Search result.
      if (line.startsWith("bestmove")) {
        const parts = line.split(/\s+/);
        const move = parts[1];
        const task = inFlightRef.current;
        inFlightRef.current = null;
        if (task) {
          const cp =
            lastMateRef.current == null ? lastCpRef.current : undefined;
          const mate =
            lastMateRef.current == null ? undefined : lastMateRef.current;
          if (task.kind === "go") {
            if (!move || move === "(none)") {
              task.resolve(null);
            } else {
              const promotion = move.length === 5 ? move[4] : undefined;
              task.resolve({ move, promotion });
            }
          } else if (task.kind === "analyze") {
            const noMove = !move || move === "(none)";
            task.resolve({
              bestMove: noMove ? "" : move,
              promotion: !noMove && move.length === 5 ? move[4] : undefined,
              cp,
              mate,
              depth: lastDepthRef.current,
            });
          } else {
            task.resolve({ cp, mate, depth: lastDepthRef.current });
          }
        }
        sendNext();
      }
    };

    worker.onerror = (ev) => {
      setError(ev.message ?? "Worker error");
    };

    // Begin the UCI handshake.
    worker.postMessage("uci");

    return () => {
      cancelled = true;
      try {
        worker.postMessage("quit");
      } catch {
        /* ignore */
      }
      worker.terminate();
      workerRef.current = null;
      readyRef.current = false;
      inFlightRef.current = null;
      queueRef.current = [];
    };
  }, [sendNext]);

  const requestBestMove = useCallback(
    (fen: string, depth: number) => {
      return new Promise<BestMoveResult | null>((resolve) => {
        // A go request takes priority — drop any queued evals.
        queueRef.current = queueRef.current.filter((t) => {
          if (t.kind === "eval") {
            t.resolve(null);
            return false;
          }
          return true;
        });
        queueRef.current.push({ kind: "go", fen, depth, resolve });
        sendNext();
      });
    },
    [sendNext]
  );

  const requestEval = useCallback(
    (fen: string, depth = 12) => {
      return new Promise<EngineEval | null>((resolve) => {
        // Coalesce: replace queued eval with the fresher one.
        queueRef.current = queueRef.current.filter((t) => {
          if (t.kind === "eval") {
            t.resolve(null);
            return false;
          }
          return true;
        });
        queueRef.current.push({ kind: "eval", fen, depth, resolve });
        sendNext();
      });
    },
    [sendNext]
  );

  const requestAnalysis = useCallback(
    (fen: string, depth: number) => {
      return new Promise<AnalysisResult | null>((resolve) => {
        // Don't disturb queued analyze tasks — they're part of a batched run.
        queueRef.current.push({ kind: "analyze", fen, depth, resolve });
        sendNext();
      });
    },
    [sendNext]
  );

  const stop = useCallback(() => {
    workerRef.current?.postMessage("stop");
  }, []);

  return { ready, error, requestBestMove, requestEval, requestAnalysis, stop };
}
