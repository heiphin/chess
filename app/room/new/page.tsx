import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import NewRoomForm from "./NewRoomForm";

export default async function NewRoomPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=/room/new");

  return (
    <AppShell>
      <NewRoomForm userId={user.id} />
    </AppShell>
  );
}
