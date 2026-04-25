"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import Board from "@/components/chess/Board";
import Clock from "@/components/chess/Clock";
import MoveHistory from "@/components/chess/MoveHistory";
import CapturedPieces from "@/components/chess/CapturedPieces";
import GameResultModal from "@/components/chess/GameResultModal";
import { useAuth } from "@/contexts/AuthContext";
import { createClient } from "@/lib/supabase/client";
import {
  useMultiplayer,
  useMoveSubscription,
  replayMoves,
} from "@/hooks/useMultiplayer";
import { TIME_CONTROLS, type ChessColor, type GameEndReason } from "@/types/chess";
import type { Profile, Room, RoomMove } from "@/types/database";

const HEARTBEAT_INTERVAL_MS = 10_000;
const DISCONNECT_TIMEOUT_MS = 30_000;

interface RoomViewProps {
  roomId: string;
  currentUserId: string;
  currentUsername: string;
  initialRoom: Room;
  initialWhite: Profile | null;
  initialBlack: Profile | null;
  initialMoves: { uci: string; san: string }[];
}

function findKingSquare(chess: Chess, color: ChessColor): Square | null {
  const board = chess.board();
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

function computeCaptured(chess: Chess) {
  const STARTING: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const counts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  } as Record<ChessColor, Record<string, number>>;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq || sq.type === "k") continue;
      counts[sq.color as ChessColor][sq.type] += 1;
    }
  }
  const byWhite: string[] = [];
  const byBlack: string[] = [];
  Object.keys(STARTING).forEach((p) => {
    const start = STARTING[p];
    for (let i = 0; i < Math.max(0, start - counts.b[p]); i++) byWhite.push(p);
    for (let i = 0; i < Math.max(0, start - counts.w[p]); i++) byBlack.push(p);
  });
  return { byWhite, byBlack };
}

export default function RoomView({
  roomId,
  currentUserId,
  currentUsername,
  initialRoom,
  initialWhite,
  initialBlack,
  initialMoves,
}: RoomViewProps) {
  const router = useRouter();
  // We only need refreshProfile from auth — user/profile come from server props,
  // so the page doesn't gate rendering on AuthContext loading anymore.
  const { refreshProfile } = useAuth();
  const supabase = createClient();

  const { room, white, black, error, refresh } = useMultiplayer(roomId, {
    room: initialRoom,
    white: initialWhite,
    black: initialBlack,
  });

  // Replay the existing moves once so the chess state and history match the
  // server's snapshot. Done in a useState initializer to run exactly once.
  const initialChess = useMemo(() => {
    const { chess, fen, pgn } = replayMoves(initialMoves.map((m) => m.uci));
    const verbose = chess.history({ verbose: true });
    const sanList = verbose.map((m) => ({
      san: m.san,
      from: m.from as Square,
      to: m.to as Square,
      color: m.color as ChessColor,
    }));
    const last =
      verbose.length > 0
        ? {
            from: verbose[verbose.length - 1].from as Square,
            to: verbose[verbose.length - 1].to as Square,
          }
        : null;
    return { chess, fen, pgn, sanList, last };
    // initialMoves is stable per server render — replay only once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [chessFen, setChessFen] = useState<string>(initialChess.fen);
  const [pgn, setPgn] = useState<string>(initialChess.pgn);
  const [historySan, setHistorySan] = useState<
    { san: string; from: Square; to: Square; color: ChessColor }[]
  >(initialChess.sanList);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    initialChess.last
  );
  const [submitting, setSubmitting] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [ratingChange, setRatingChange] = useState<number | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [finishedGameId, setFinishedGameId] = useState<string | null>(null);

  // Live clock display state, recomputed every 200ms.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(t);
  }, []);

  const chessRef = useRef<Chess>(initialChess.chess);

  // ====================================================================
  // Auto-join as guest
  // ====================================================================
  useEffect(() => {
    if (!room) return;
    if (room.status === "waiting" && room.host_id !== currentUserId && !room.guest_id) {
      if (joining) return;
      setJoining(true);
      supabase
        .rpc("join_room", { p_room_id: roomId })
        .then(({ error: rpcError }) => {
          setJoining(false);
          if (rpcError) {
            setJoinError(rpcError.message);
          } else {
            refresh();
          }
        });
    }
  }, [room, roomId, currentUserId, supabase, refresh, joining]);

  // ====================================================================
  // Subscribe to incoming moves
  // ====================================================================
  const onIncomingMove = useCallback((move: RoomMove) => {
    const verbose = chessRef.current.history({ verbose: true });
    if (verbose.length >= move.ply) return; // already applied (our own optimistic emit)
    try {
      const result = chessRef.current.move({
        from: move.uci.slice(0, 2) as Square,
        to: move.uci.slice(2, 4) as Square,
        promotion:
          move.uci.length === 5
            ? (move.uci[4] as "q" | "r" | "b" | "n")
            : undefined,
      });
      if (result) {
        setChessFen(chessRef.current.fen());
        setPgn(chessRef.current.pgn());
        setLastMove({ from: result.from as Square, to: result.to as Square });
        setHistorySan(
          chessRef.current.history({ verbose: true }).map((m) => ({
            san: m.san,
            from: m.from as Square,
            to: m.to as Square,
            color: m.color as ChessColor,
          }))
        );
      }
    } catch {
      // Out of sync — caller can refresh by reloading.
    }
  }, []);
  useMoveSubscription(roomId, onIncomingMove);

  // ====================================================================
  // Heartbeat
  //
  // CRITICAL: do NOT depend on the whole `room` object here. Each heartbeat
  // PATCH triggers a postgres-changes UPDATE event, which calls refresh() and
  // produces a brand-new `room` reference. With `room` in deps the effect
  // would tear down + restart the interval (and fire an immediate `beat()`)
  // on every tick, creating a runaway loop of dozens of PATCH/sec that
  // saturates the realtime channel and the browser's HTTP connection pool.
  // ====================================================================
  const isWhite = room?.white_id === currentUserId;
  const isBlack = room?.black_id === currentUserId;
  const heartbeatActive = room?.status === "active" && (isWhite || isBlack);
  useEffect(() => {
    if (!heartbeatActive) return;
    const beat = async () => {
      const ts = new Date().toISOString();
      const update = isWhite
        ? { white_heartbeat_at: ts }
        : { black_heartbeat_at: ts };
      await supabase.from("rooms").update(update).eq("id", roomId);
    };
    beat();
    const t = window.setInterval(beat, HEARTBEAT_INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [heartbeatActive, isWhite, roomId, supabase]);

  // ====================================================================
  // Disconnect detection — opponent's heartbeat too old → call finish_room
  // ====================================================================
  useEffect(() => {
    if (!room || room.status !== "active") return;
    const isWhiteLocal = room.white_id === currentUserId;
    const isBlackLocal = room.black_id === currentUserId;
    if (!isWhiteLocal && !isBlackLocal) return;

    const opponentHb = isWhiteLocal ? room.black_heartbeat_at : room.white_heartbeat_at;
    if (!opponentHb) return;
    const elapsed = Date.now() - new Date(opponentHb).getTime();
    if (elapsed > DISCONNECT_TIMEOUT_MS) {
      const myColor: ChessColor = isWhiteLocal ? "w" : "b";
      finalize(myColor, "timeout");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, now, currentUserId]);

  // ====================================================================
  // Game over detection (checkmate/stalemate from chess.js state)
  // ====================================================================
  const checkmateFinalizedRef = useRef(false);
  useEffect(() => {
    if (!room || room.status !== "active") return;
    if (checkmateFinalizedRef.current) return;
    if (chessRef.current.isCheckmate()) {
      checkmateFinalizedRef.current = true;
      const winner: ChessColor = chessRef.current.turn() === "w" ? "b" : "w";
      finalize(winner, "checkmate");
    } else if (chessRef.current.isStalemate()) {
      checkmateFinalizedRef.current = true;
      finalize("draw", "stalemate");
    } else if (chessRef.current.isInsufficientMaterial()) {
      checkmateFinalizedRef.current = true;
      finalize("draw", "insufficient");
    } else if (chessRef.current.isDraw()) {
      checkmateFinalizedRef.current = true;
      finalize("draw", "draw");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chessFen, room]);

  // ====================================================================
  // Show result modal when room flips to finished
  // ====================================================================
  useEffect(() => {
    if (!room || room.status !== "finished") return;
    setResultOpen(true);
    if (room.white_id === currentUserId || room.black_id === currentUserId) {
      const change =
        room.white_id === currentUserId
          ? room.white_rating_change
          : room.black_rating_change;
      setRatingChange(change ?? 0);
    }
    refreshProfile();
    if (!finishedGameId) {
      supabase
        .from("games")
        .select("id")
        .eq("room_id", room.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setFinishedGameId(data.id);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.id]);

  // ====================================================================
  // Live clock computation
  // ====================================================================
  const { displayedWhiteMs, displayedBlackMs, displayedTurn, isFlagged } = useMemo(() => {
    if (!room || room.status !== "active") {
      return {
        displayedWhiteMs: room?.white_time_ms ?? 0,
        displayedBlackMs: room?.black_time_ms ?? 0,
        displayedTurn: (room?.current_turn ?? "w") as ChessColor,
        isFlagged: null as ChessColor | null,
      };
    }
    const since = room.last_move_at
      ? Date.now() - new Date(room.last_move_at).getTime()
      : 0;
    let w = room.white_time_ms;
    let b = room.black_time_ms;
    if (room.current_turn === "w") w = Math.max(0, w - since);
    else b = Math.max(0, b - since);

    const flagged = w === 0 ? "w" : b === 0 ? "b" : null;
    return {
      displayedWhiteMs: w,
      displayedBlackMs: b,
      displayedTurn: room.current_turn as ChessColor,
      isFlagged: flagged as ChessColor | null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, now]);

  // Local flag detection
  useEffect(() => {
    if (!isFlagged || !room || room.status !== "active") return;
    const winner: ChessColor = isFlagged === "w" ? "b" : "w";
    if (room.white_id !== currentUserId && room.black_id !== currentUserId) return;
    finalize(winner, "timeout");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFlagged, room, currentUserId]);

  // ====================================================================
  // Submit a move
  // ====================================================================
  const myColor: ChessColor | null = !room
    ? null
    : room.white_id === currentUserId
    ? "w"
    : room.black_id === currentUserId
    ? "b"
    : null;

  const isMyTurn =
    myColor !== null && room?.status === "active" && displayedTurn === myColor;

  const performMove = useCallback(
    (from: Square, to: Square, promotion?: string): boolean => {
      if (!room || !myColor) return false;
      if (room.current_turn !== myColor) return false;
      if (submitting) return false;

      let move;
      try {
        move = chessRef.current.move({
          from,
          to,
          promotion: (promotion as "q" | "r" | "b" | "n" | undefined) ?? "q",
        });
      } catch {
        return false;
      }
      if (!move) return false;

      const elapsed = room.last_move_at
        ? Date.now() - new Date(room.last_move_at).getTime()
        : 0;
      let whiteAfter = room.white_time_ms;
      let blackAfter = room.black_time_ms;
      if (myColor === "w") {
        whiteAfter = Math.max(0, whiteAfter - elapsed) + (room.increment_ms || 0);
      } else {
        blackAfter = Math.max(0, blackAfter - elapsed) + (room.increment_ms || 0);
      }

      const ply = chessRef.current.history().length;
      const fenAfter = chessRef.current.fen();
      const newPgn = chessRef.current.pgn();
      const nextTurn: ChessColor = myColor === "w" ? "b" : "w";
      const uci = move.from + move.to + (move.promotion ?? "");

      // Optimistic UI
      setChessFen(fenAfter);
      setPgn(newPgn);
      setLastMove({ from: move.from as Square, to: move.to as Square });
      setHistorySan(
        chessRef.current.history({ verbose: true }).map((m) => ({
          san: m.san,
          from: m.from as Square,
          to: m.to as Square,
          color: m.color as ChessColor,
        }))
      );

      setSubmitting(true);
      Promise.all([
        supabase.from("room_moves").insert({
          room_id: room.id,
          ply,
          uci,
          san: move.san,
          fen_after: fenAfter,
          white_time_ms_after: whiteAfter,
          black_time_ms_after: blackAfter,
          player_id: currentUserId,
        }),
        supabase
          .from("rooms")
          .update({
            fen: fenAfter,
            pgn: newPgn,
            current_turn: nextTurn,
            white_time_ms: whiteAfter,
            black_time_ms: blackAfter,
            last_move_at: new Date().toISOString(),
          })
          .eq("id", room.id),
      ]).finally(() => setSubmitting(false));

      return true;
    },
    [room, currentUserId, myColor, submitting, supabase]
  );

  // ====================================================================
  // Finish room (idempotent)
  // ====================================================================
  const finalizingRef = useRef(false);
  const finalize = async (winner: ChessColor | "draw", reason: GameEndReason) => {
    if (finalizingRef.current) return;
    if (!room || room.status === "finished") return;
    finalizingRef.current = true;
    const { error: rpcError } = await supabase.rpc("finish_room", {
      p_room_id: room.id,
      p_winner: winner,
      p_reason: reason,
    });
    if (rpcError) console.error("[room] finish_room error:", rpcError);
    refresh();
  };

  const handleResign = () => {
    if (!myColor) return;
    finalize(myColor === "w" ? "b" : "w", "resign");
  };

  // ====================================================================
  // Helpers for Board props
  // ====================================================================
  const legalMovesFrom = useCallback(
    (square: Square): Square[] => {
      const moves = chessRef.current.moves({ square, verbose: true });
      return moves.map((m) => m.to as Square);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessFen]
  );
  const pieceAt = useCallback(
    (square: Square) => {
      const p = chessRef.current.get(square);
      if (!p) return null;
      return { type: p.type, color: p.color as ChessColor };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessFen]
  );

  const inCheck = chessRef.current.inCheck();
  const kingSq = inCheck
    ? findKingSquare(chessRef.current, chessRef.current.turn() as ChessColor)
    : null;
  const captured = computeCaptured(chessRef.current);

  // ====================================================================
  // Render branches
  // ====================================================================
  if (error || !room) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <h1 className="text-2xl font-bold">Комната не найдена</h1>
        <p className="mt-2 text-white/60">{error ?? "Возможно, ссылка устарела."}</p>
        <Link
          href="/room/new"
          className="mt-6 inline-block rounded-md bg-emerald-500 px-4 py-2 font-semibold hover:bg-emerald-600"
        >
          Создать новую
        </Link>
      </div>
    );
  }

  // Waiting room (host before guest joins)
  if (room.status === "waiting") {
    const link =
      typeof window !== "undefined" ? `${window.location.origin}/room/${room.id}` : "";
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        {joinError && (
          <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {joinError}
          </div>
        )}
        {room.host_id === currentUserId ? (
          <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center">
            <div className="text-5xl">⏳</div>
            <h1 className="mt-3 text-2xl font-bold">Ожидание соперника…</h1>
            <p className="mt-1 text-white/60">Отправьте эту ссылку другу:</p>
            <div className="mt-4 flex gap-2">
              <input
                readOnly
                value={link}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="flex-1 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(link);
                  setLinkCopied(true);
                  setTimeout(() => setLinkCopied(false), 2000);
                }}
                className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold hover:bg-emerald-600"
              >
                {linkCopied ? "✓ Скопировано" : "Копировать"}
              </button>
            </div>
            <div className="mt-4 text-xs text-white/40">
              Контроль:{" "}
              {TIME_CONTROLS.find((t) => t.id === room.time_control)?.label} ·{" "}
              {room.is_rated ? "рейтинговая" : "дружеская"}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center">
            <div className="text-5xl">🚪</div>
            <h1 className="mt-3 text-2xl font-bold">Подключение…</h1>
          </div>
        )}
      </div>
    );
  }

  // Game UI
  const opponent = myColor === "w" ? black : white;
  const me = myColor === "w" ? white : black;
  const orientation: ChessColor = myColor ?? "w";
  const opponentLabel: ChessColor = orientation === "w" ? "b" : "w";
  const opponentRating = opponent
    ? room.time_control === "bullet"
      ? opponent.bullet_rating
      : room.time_control === "blitz"
      ? opponent.blitz_rating
      : opponent.rapid_rating
    : 0;
  const myRating = me
    ? room.time_control === "bullet"
      ? me.bullet_rating
      : room.time_control === "blitz"
      ? me.blitz_rating
      : me.rapid_rating
    : 0;

  const result =
    room.status === "finished" && room.winner
      ? {
          winner: room.winner as ChessColor | "draw",
          reason: (room.result_reason ?? "checkmate") as GameEndReason,
        }
      : null;

  return (
    <>
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
            {/* Opponent */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-base font-semibold uppercase sm:h-10 sm:w-10 sm:text-lg">
                  {opponent ? opponent.username[0] : "?"}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold sm:text-sm">
                    {opponent?.username ?? "Соперник"}
                  </div>
                  <div className="text-[11px] text-white/50 sm:text-xs">
                    {opponentLabel === "w" ? "Белые" : "Чёрные"} · {opponentRating}
                  </div>
                </div>
              </div>
              <div className="w-32 sm:w-44">
                <Clock
                  ms={orientation === "w" ? displayedBlackMs : displayedWhiteMs}
                  active={room.status === "active" && displayedTurn !== orientation}
                  label={opponentLabel === "w" ? "Белые" : "Чёрные"}
                />
              </div>
            </div>
            <CapturedPieces
              pieces={orientation === "w" ? captured.byBlack : captured.byWhite}
              color={orientation === "w" ? "w" : "b"}
            />

            <Board
              fen={chessFen}
              orientation={orientation}
              lastMove={lastMove}
              kingInCheckSquare={kingSq}
              isInteractive={isMyTurn && !submitting}
              legalMovesFrom={legalMovesFrom}
              pieceAt={pieceAt}
              onMove={performMove}
            />

            {/* Player */}
            <CapturedPieces
              pieces={orientation === "w" ? captured.byWhite : captured.byBlack}
              color={orientation === "w" ? "b" : "w"}
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-base font-semibold uppercase sm:h-10 sm:w-10 sm:text-lg">
                  {currentUsername[0] ?? "?"}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold sm:text-sm">
                    {currentUsername}
                  </div>
                  <div className="text-[11px] text-white/50 sm:text-xs">
                    {orientation === "w" ? "Белые" : "Чёрные"} · {myRating}
                  </div>
                </div>
              </div>
              <div className="w-32 sm:w-44">
                <Clock
                  ms={orientation === "w" ? displayedWhiteMs : displayedBlackMs}
                  active={room.status === "active" && displayedTurn === orientation}
                  label={orientation === "w" ? "Белые" : "Чёрные"}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleResign}
                disabled={room.status !== "active" || !myColor}
                className="flex-1 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Сдаться
              </button>
              {room.status === "finished" && (
                <Link
                  href="/room/new"
                  className="flex-1 rounded-md bg-emerald-500 px-3 py-2.5 text-center text-sm font-semibold hover:bg-emerald-600"
                >
                  Новая партия
                </Link>
              )}
            </div>

            <details className="rounded-lg border border-white/10 bg-white/5 lg:hidden">
              <summary className="cursor-pointer px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                Ходы ({historySan.length})
              </summary>
              <div className="max-h-72 overflow-y-auto">
                <MoveHistory history={historySan as never} />
              </div>
            </details>
          </div>

          <div className="hidden h-[640px] lg:block">
            <MoveHistory history={historySan as never} />
          </div>
        </div>
      </div>

      <GameResultModal
        open={resultOpen}
        onClose={() => setResultOpen(false)}
        result={result}
        playerColor={orientation}
        ratingChange={ratingChange}
        playAgainLabel="Новая комната"
        onPlayAgain={() => router.push("/room/new")}
        gameId={finishedGameId}
      />
    </>
  );
}
