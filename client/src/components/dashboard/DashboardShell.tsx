"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAuth } from "@/components/auth/AuthProvider";
import { LogOutIcon } from "@/components/ui/Icons";
import { Logo } from "@/components/ui/Logo";
import { PageLoader } from "@/components/ui/PageLoader";
import { ROLE_LABELS, dashboardPath } from "@/lib/auth";

/**
 * Wraps every /dashboard route: checks the session first (RequireAuth), then
 * renders the shared header with the signed-in user and a logout button.
 */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth fullScreen>
      <DashboardFrame>{children}</DashboardFrame>
    </RequireAuth>
  );
}

function DashboardFrame({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) {
    return <PageLoader fullScreen label="Loading your dashboard…" />;
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    // Clearing the session sends RequireAuth back to /login automatically.
    await logout();
  }

  const initial = user.name.trim().charAt(0).toUpperCase() || "T";

  return (
    <div className="relative flex min-h-screen flex-1 flex-col">
      <div
        aria-hidden
        className="hero-glow pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
      />

      <header className="relative z-20 border-b border-white/[0.06] bg-navy-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link
            href={dashboardPath(user.role)}
            aria-label="TurfBook dashboard"
            className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
          >
            <Logo />
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden text-right md:block">
              <p className="max-w-[190px] truncate text-sm font-semibold text-white">
                {user.name}
              </p>
              <p className="font-mono text-[10px] tracking-[0.18em] text-pitch-300 uppercase">
                {ROLE_LABELS[user.role]}
              </p>
            </div>

            <span
              aria-hidden
              className="hidden size-10 shrink-0 place-items-center rounded-full border border-pitch-400/30 bg-pitch-400/15 font-display text-lg font-bold text-pitch-300 uppercase sm:grid"
            >
              {initial}
            </span>

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              aria-label="Log out"
              className="inline-flex size-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 text-sm font-semibold whitespace-nowrap text-white transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:h-auto sm:w-auto sm:px-4 sm:py-2.5"
            >
              <LogOutIcon className="size-4" />
              <span className="hidden sm:inline">
                {loggingOut ? "Signing out…" : "Log out"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>

      <footer className="relative z-10 border-t border-white/[0.06] px-5 py-5 text-center text-xs text-mist-400">
        TurfBook · Stage 2 preview — bookings, venues and payments arrive in Stage 3.
      </footer>
    </div>
  );
}
