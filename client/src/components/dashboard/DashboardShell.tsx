"use client";

import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAuth } from "@/components/auth/AuthProvider";
import { LogOutIcon } from "@/components/ui/Icons";
import { Logo } from "@/components/ui/Logo";
import { PageLoader } from "@/components/ui/PageLoader";
import { ROLE_LABELS, dashboardPath } from "@/lib/auth";

/**
 * Wraps every /dashboard route: checks the session first (RequireAuth), then
 * renders the shared header with the signed-in user, section links and logout.
 */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    // usePathname() is runtime URL data under Cache Components, so the
    // path-aware shell streams in behind Suspense.
    <Suspense fallback={<PageLoader fullScreen label="Loading your dashboard…" />}>
      <RequireAuth fullScreen>
        <DashboardFrame>{children}</DashboardFrame>
      </RequireAuth>
    </Suspense>
  );
}

function DashboardFrame({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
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
  const basePath = dashboardPath(user.role);
  const navItems =
    user.role === "player"
      ? [
          { label: "Overview", href: basePath },
          { label: "My bookings", href: `${basePath}/bookings` },
          { label: "Payments", href: `${basePath}/payments` },
          { label: "Browse turfs", href: "/turfs" },
        ]
      : user.role === "admin"
        ? [
            { label: "Overview", href: basePath },
            { label: "Users", href: `${basePath}/users` },
            { label: "Manage turfs", href: `${basePath}/turfs` },
            { label: "Slots", href: `${basePath}/slots` },
            { label: "All bookings", href: `${basePath}/bookings` },
            { label: "Payments", href: `${basePath}/payments` },
            { label: "Browse directory", href: "/turfs" },
          ]
        : [
            { label: "Overview", href: basePath },
            { label: "Manage turfs", href: `${basePath}/turfs` },
            { label: "Slots", href: `${basePath}/slots` },
            { label: "Booking requests", href: `${basePath}/bookings` },
            { label: "Browse directory", href: "/turfs" },
          ];

  function isNavActive(href: string): boolean {
    if (href === "/turfs") {
      return pathname === "/turfs" || pathname.startsWith("/turfs/");
    }
    if (href === basePath) return pathname === basePath;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="relative flex min-h-screen flex-1 flex-col">
      <div
        aria-hidden
        className="hero-glow pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
      />

      <header className="relative z-20 border-b border-white/[0.06] bg-navy-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link
            href={basePath}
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

        <nav
          aria-label="Dashboard sections"
          className="border-t border-white/[0.06]"
        >
          <div className="mx-auto flex w-full max-w-6xl gap-1.5 overflow-x-auto px-5 py-2.5 sm:px-8">
            {navItems.map((item) => {
              const active = isNavActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex shrink-0 items-center rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                    active
                      ? "border border-pitch-400/30 bg-pitch-400/15 text-pitch-200"
                      : "border border-transparent text-mist-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>

      <footer className="relative z-10 border-t border-white/[0.06] px-5 py-5 text-center text-xs text-mist-400">
        TurfBook · Stage 6 — role dashboards, live statistics and admin user
        management.
      </footer>
    </div>
  );
}
