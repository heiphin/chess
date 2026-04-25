import { notFound, redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import RoomView from "./RoomView";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth/login?next=/room/${id}`);

  // Fetch the room + the viewer's profile + existing moves in parallel.
  const [{ data: room }, { data: myProfile }, { data: existingMoves }] =
    await Promise.all([
      supabase.from("rooms").select("*").eq("id", id).maybeSingle(),
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("room_moves")
        .select("uci, san")
        .eq("room_id", id)
        .order("ply", { ascending: true }),
    ]);

  if (!room) notFound();

  // Pre-resolve white/black profiles so the client renders the avatars
  // and ratings without a second round-trip.
  const otherIds = Array.from(
    new Set(
      [room.host_id, room.white_id, room.black_id, room.guest_id].filter(
        (x): x is string => !!x && x !== user.id
      )
    )
  );
  let whiteProfile: Profile | null = null;
  let blackProfile: Profile | null = null;
  if (otherIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .in("id", otherIds);
    if (profiles) {
      whiteProfile =
        profiles.find((p) => p.id === room.white_id) ??
        (room.white_id === user.id ? myProfile : null) ??
        null;
      blackProfile =
        profiles.find((p) => p.id === room.black_id) ??
        (room.black_id === user.id ? myProfile : null) ??
        null;
    }
  }
  // Fill in viewer's own slot if they're already seated.
  if (!whiteProfile && room.white_id === user.id) whiteProfile = myProfile ?? null;
  if (!blackProfile && room.black_id === user.id) blackProfile = myProfile ?? null;

  return (
    <AppShell>
      <RoomView
        roomId={id}
        currentUserId={user.id}
        currentUsername={myProfile?.username ?? "?"}
        initialRoom={room}
        initialWhite={whiteProfile}
        initialBlack={blackProfile}
        initialMoves={existingMoves ?? []}
      />
    </AppShell>
  );
}
