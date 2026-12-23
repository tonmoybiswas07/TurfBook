import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

/** Shared frame for /login and /register: brand header, glow background, card. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="bg-pitch-grid absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,black,transparent)]"
      />
      <div aria-hidden className="hero-glow absolute inset-0 opacity-80" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-6 sm:px-8">
        <Link
          href="/"
          aria-label="TurfBook — home"
          className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
        >
          <Logo />
        </Link>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-mist-200 transition hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
        >
          <span className="sm:hidden">Home</span>
          <span className="hidden sm:inline">Back to home</span>
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-6 sm:px-8 sm:py-10">
        {children}
      </main>

      <footer className="relative z-10 px-5 pb-6 text-center text-xs text-mist-400">
        © 2026 TurfBook · Secure accounts for players, owners and admins.
      </footer>
    </div>
  );
}
