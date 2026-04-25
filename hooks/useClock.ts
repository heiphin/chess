"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChessColor } from "@/types/chess";

export interface UseClockOptions {
  initialMs: number;
  incrementMs: number;
  onFlag?: (loser: ChessColor) => void;
}

export interface UseClockReturn {
  whiteMs: number;
  blackMs: number;
  active: ChessColor | null;
  start: (color: ChessColor) => void;
  switchTo: (color: ChessColor) => void;
  stop: () => void;
  reset: (initialMs?: number) => void;
}

const TICK_MS = 100;

export function useClock({ initialMs, incrementMs, onFlag }: UseClockOptions): UseClockReturn {
  const [whiteMs, setWhiteMs] = useState(initialMs);
  const [blackMs, setBlackMs] = useState(initialMs);
  const [active, setActive] = useState<ChessColor | null>(null);

  const intervalRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const flaggedRef = useRef<boolean>(false);
  const onFlagRef = useRef(onFlag);
  const incrementMsRef = useRef(incrementMs);
  const initialMsRef = useRef(initialMs);

  useEffect(() => {
    onFlagRef.current = onFlag;
  }, [onFlag]);
  useEffect(() => {
    incrementMsRef.current = incrementMs;
  }, [incrementMs]);
  useEffect(() => {
    initialMsRef.current = initialMs;
  }, [initialMs]);

  const stopInterval = useCallback(() => {
    if (intervalRef.current != null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const ensureInterval = useCallback(() => {
    if (intervalRef.current != null) return;
    lastTickRef.current = Date.now();
    intervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setActive((current) => {
        if (current == null) return current;
        if (current === "w") {
          setWhiteMs((ms) => {
            const next = Math.max(0, ms - delta);
            if (next === 0 && !flaggedRef.current) {
              flaggedRef.current = true;
              onFlagRef.current?.("w");
            }
            return next;
          });
        } else {
          setBlackMs((ms) => {
            const next = Math.max(0, ms - delta);
            if (next === 0 && !flaggedRef.current) {
              flaggedRef.current = true;
              onFlagRef.current?.("b");
            }
            return next;
          });
        }
        return current;
      });
    }, TICK_MS);
  }, []);

  const start = useCallback(
    (color: ChessColor) => {
      flaggedRef.current = false;
      setActive(color);
      ensureInterval();
    },
    [ensureInterval]
  );

  const switchTo = useCallback(
    (color: ChessColor) => {
      const justMoved: ChessColor = color === "w" ? "b" : "w";
      if (incrementMsRef.current > 0) {
        if (justMoved === "w") setWhiteMs((ms) => ms + incrementMsRef.current);
        else setBlackMs((ms) => ms + incrementMsRef.current);
      }
      lastTickRef.current = Date.now();
      setActive(color);
      ensureInterval();
    },
    [ensureInterval]
  );

  const stop = useCallback(() => {
    setActive(null);
    stopInterval();
  }, [stopInterval]);

  const reset = useCallback(
    (newInitial?: number) => {
      stopInterval();
      flaggedRef.current = false;
      const v = newInitial ?? initialMsRef.current;
      setWhiteMs(v);
      setBlackMs(v);
      setActive(null);
    },
    [stopInterval]
  );

  useEffect(() => {
    return () => stopInterval();
  }, [stopInterval]);

  return { whiteMs, blackMs, active, start, switchTo, stop, reset };
}
