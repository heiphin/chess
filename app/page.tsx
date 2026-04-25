import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-[#1a1a2e] text-white">
      <header className="border-b border-white/5 bg-[#13131f]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl leading-none text-emerald-400">♟</span>
            <span className="text-lg font-bold tracking-tight">Gambit</span>
          </Link>
          <div className="flex gap-2">
            <Link
              href="/auth/login"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
            >
              Войти
            </Link>
            <Link
              href="/auth/signup"
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-semibold hover:bg-emerald-600"
            >
              Регистрация
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100vh-65px)] max-w-3xl flex-col items-center justify-center gap-6 px-4 py-12 text-center">
        <div className="text-7xl text-emerald-400">♟</div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Gambit</h1>
        <p className="max-w-md text-base text-white/60 sm:text-lg">
          Современная шахматная платформа: играйте против Stockfish или приглашайте друзей по ссылке.
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/auth/signup"
            className="rounded-md bg-emerald-500 px-8 py-3 text-base font-semibold text-white hover:bg-emerald-600"
          >
            Создать аккаунт
          </Link>
          <Link
            href="/gambit"
            className="rounded-md border border-white/15 bg-white/5 px-8 py-3 text-base font-semibold text-white hover:bg-white/10"
          >
            Сыграть с ИИ без регистрации
          </Link>
        </div>
      </main>
    </div>
  );
}
