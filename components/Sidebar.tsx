"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  comingSoon?: boolean;
  matchPaths?: string[];
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5z" />
    </svg>
  );
}
function BotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <rect x="4" y="7" width="16" height="12" rx="2" />
      <circle cx="9" cy="13" r="1.5" fill="currentColor" />
      <circle cx="15" cy="13" r="1.5" fill="currentColor" />
      <path d="M12 3v4M9 19v2M15 19v2" />
    </svg>
  );
}
function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20c0-3 3-5 6-5s6 2 6 5" />
      <path d="M15 20c0-2 2-4 4-4" />
    </svg>
  );
}
function PuzzleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <path d="M10 3h4v3a2 2 0 1 0 4 0V3h3v4h-3a2 2 0 1 0 0 4h3v3h-3a2 2 0 1 1 0 4h3v3h-4v-3a2 2 0 1 0-4 0v3H7v-4h-.5a2 2 0 1 1 0-4H7v-4H4V7h3v-.5a2 2 0 1 1 4 0V7h-1V3z" />
    </svg>
  );
}
function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4V4z" />
      <path d="M20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7V4z" />
    </svg>
  );
}
function TrophyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <path d="M8 4h8v6a4 4 0 0 1-8 0V4z" />
      <path d="M5 4h3v3a3 3 0 1 1-3-3zM19 4h-3v3a3 3 0 1 0 3-3z" />
      <path d="M9 14v2h6v-2M8 18h8M10 18v3M14 18v3" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function ChartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M3 3v18h18" />
      <path d="M7 14l4-4 3 3 5-7" />
    </svg>
  );
}
function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
      <path d="M6 6l12 12M6 18L18 6" />
    </svg>
  );
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Главная", icon: <HomeIcon />, matchPaths: ["/dashboard"] },
  { href: "/gambit", label: "Игра с ИИ", icon: <BotIcon />, matchPaths: ["/gambit"] },
  { href: "/room/new", label: "Мультиплеер", icon: <UsersIcon />, matchPaths: ["/room"] },
  { href: "/ratings", label: "Рейтинги", icon: <ChartIcon />, matchPaths: ["/ratings"] },
  { href: "/puzzles", label: "Задачи", icon: <PuzzleIcon />, matchPaths: ["/puzzles"] },
  { href: "#", label: "Уроки", icon: <BookIcon />, comingSoon: true },
  { href: "#", label: "Турниры", icon: <TrophyIcon />, comingSoon: true },
  { href: "#", label: "Смотреть", icon: <EyeIcon />, comingSoon: true },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();

  const isActive = (item: NavItem) => {
    if (!item.matchPaths) return false;
    return item.matchPaths.some((p) => pathname === p || pathname.startsWith(p + "/"));
  };

  return (
    <div className="flex h-full flex-col bg-[#0f0f1a]">
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="flex items-center gap-2 px-5 py-5"
      >
        <span className="text-3xl leading-none text-emerald-400">♟</span>
        <span className="text-xl font-bold tracking-tight">Gambit</span>
      </Link>

      <nav className="flex-1 px-2">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          if (item.comingSoon) {
            return (
              <div
                key={item.label}
                className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/35"
                title="Скоро"
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                <span className="rounded-sm bg-white/5 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/40">
                  скоро
                </span>
              </div>
            );
          }
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "text-white/75 hover:bg-white/5 hover:text-white"
              )}
            >
              <span className="shrink-0">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-3">
        {user && profile ? (
          <div className="flex flex-col gap-2">
            <Link
              href={`/profile/${profile.username}`}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-white/5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/30 text-sm font-bold uppercase">
                {profile.username[0]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{profile.username}</div>
                <div className="text-xs text-white/40">Профиль</div>
              </div>
            </Link>
            <button
              onClick={async () => {
                await signOut();
                onNavigate?.();
              }}
              className="rounded-md px-2 py-1.5 text-left text-xs text-white/50 transition-colors hover:bg-red-500/10 hover:text-red-300"
            >
              Выйти
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              href="/auth/login"
              onClick={onNavigate}
              className="rounded-md border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-medium hover:bg-white/10"
            >
              Войти
            </Link>
            <Link
              href="/auth/signup"
              onClick={onNavigate}
              className="rounded-md bg-emerald-500 px-3 py-2 text-center text-sm font-semibold hover:bg-emerald-600"
            >
              Регистрация
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-white/5 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <aside className="absolute left-0 top-0 h-full w-64 border-r border-white/10 shadow-2xl">
            <SidebarContent onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}

export function MobileNavTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-md p-2 text-white/80 transition-colors hover:bg-white/10 lg:hidden"
      aria-label="Открыть меню"
    >
      <MenuIcon />
    </button>
  );
}

export function CloseIconExport() {
  return <CloseIcon />;
}
