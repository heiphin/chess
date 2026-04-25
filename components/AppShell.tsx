"use client";

import { useState } from "react";
import Link from "next/link";
import Sidebar, { MobileNavTrigger } from "./Sidebar";
import { useAuth } from "@/contexts/AuthContext";

interface AppShellProps {
  children: React.ReactNode;
  /** Optional content rendered inside the mobile top bar, right of the brand. */
  topRight?: React.ReactNode;
}

export default function AppShell({ children, topRight }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { profile } = useAuth();

  return (
    <div className="flex min-h-screen bg-[#1a1a2e] text-white">
      <Sidebar open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-white/5 bg-[#13131f] px-3 py-2 lg:hidden">
          <div className="flex items-center gap-2">
            <MobileNavTrigger onClick={() => setMobileNavOpen(true)} />
            <Link href="/dashboard" className="flex items-center gap-1.5">
              <span className="text-xl leading-none text-emerald-400">♟</span>
              <span className="text-base font-bold tracking-tight">Gambit</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            {topRight}
            {profile && (
              <Link
                href={`/profile/${profile.username}`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/30 text-xs font-bold uppercase"
              >
                {profile.username[0]}
              </Link>
            )}
          </div>
        </div>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
