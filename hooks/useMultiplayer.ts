"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Room, RoomMove } from "@/types/database";

export interface MultiplayerState {
  room: Room | null;
  white: Profile | null;
  black: Profile | null;
  loading: boolean;
  error: string | null;
}

export interface MultiplayerInitial {
  room: Room;
  white: Profile | null;
  black: Profile | null;
}

export function useMultiplayer(
  roomId: string,
  initial?: MultiplayerInitial
): MultiplayerState & {
  refresh: () => Promise<void>;
} {
  const supabase = createClient();
  // When server-side gave us initial data, render immediately — no loading flash.
  const [state, setState] = useState<MultiplayerState>(() =>
    initial
      ? {
          room: initial.room,
          white: initial.white,
          black: initial.black,
          loading: false,
          error: null,
        }
      : { room: null, white: null, black: null, loading: true, error: null }
  );

  const refresh = useCallback(async () => {
    const { data: room, error } = await supabase
      .from("rooms")
      .select("*")
      .eq("id", roomId)
      .maybeSingle();
    if (error) {
      setState((s) => ({ ...s, loading: false, error: error.message }));
      return;
    }
    if (!room) {
      setState((s) => ({ ...s, loading: false, error: "Комната не найдена" }));
      return;
    }

    const userIds = [room.white_id, room.black_id, room.host_id, room.guest_id]
      .filter((x): x is string => !!x);
    let whiteProfile: Profile | null = null;
    let blackProfile: Profile | null = null;
    if (userIds.length) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds);
      if (profiles) {
        whiteProfile = profiles.find((p) => p.id === room.white_id) ?? null;
        blackProfile = profiles.find((p) => p.id === room.black_id) ?? null;
      }
    }

    setState({ room, white: whiteProfile, black: blackProfile, loading: false, error: null });
  }, [roomId, supabase]);

  useEffect(() => {
    refresh();
    // Unique channel name per effect invocation. In React Strict Mode (dev),
    // useEffect runs subscribe→cleanup→subscribe; with a fixed topic name the
    // second subscription races the first cleanup inside supabase-js v2 and
    // can stall in "joining" forever, never delivering events. A fresh topic
    // name dodges that collision entirely.
    const channelKey = `room:${roomId}:${cryptoRandom()}`;
    const channel = supabase
      .channel(channelKey)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        () => {
          refresh();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, refresh, supabase]);

  return { ...state, refresh };
}

function cryptoRandom(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface MoveSubmission {
  uci: string;
  san: string;
  fenAfter: string;
  whiteTimeMsAfter: number;
  blackTimeMsAfter: number;
  ply: number;
}

export function useMoveSubscription(
  roomId: string,
  onMove: (move: RoomMove) => void
) {
  const supabase = createClient();
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    const channelKey = `room_moves:${roomId}:${cryptoRandom()}`;
    const channel = supabase
      .channel(channelKey)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "room_moves",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          onMoveRef.current(payload.new as RoomMove);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, supabase]);
}

/**
 * Replays a list of UCI moves into a fresh Chess() to produce SAN history
 * and a current position. Used when joining an in-progress game.
 */
export function replayMoves(uciMoves: string[]): {
  chess: Chess;
  fen: string;
  pgn: string;
} {
  const chess = new Chess();
  for (const uci of uciMoves) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length === 5 ? uci[4] : undefined;
    try {
      chess.move({ from: from as Square, to: to as Square, promotion: promotion as "q" | "r" | "b" | "n" | undefined });
    } catch {
      break;
    }
  }
  return { chess, fen: chess.fen(), pgn: chess.pgn() };
}
