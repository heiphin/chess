import { redirect, notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import type { GameAnalysis } from "@/types/analysis";
import AnalysisView from "./AnalysisView";

export default async function AnalysisPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?next=/analysis/${gameId}`);

  const { data: game } = await supabase
    .from("games")
    .select("*")
    .eq("id", gameId)
    .maybeSingle();

  if (!game) notFound();

  return (
    <AppShell>
      <AnalysisView
        gameId={game.id}
        pgn={game.pgn}
        whiteUsername={game.white_username}
        blackUsername={game.black_username}
        whiteId={game.white_id}
        blackId={game.black_id}
        currentUserId={user.id}
        cached={(game.analysis as unknown as GameAnalysis | null) ?? null}
        winner={game.winner}
        reason={game.reason}
        timeControl={game.time_control}
        mode={game.mode}
      />
    </AppShell>
  );
}
