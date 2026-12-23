"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { ArrowRightIcon, MenuIcon, XIcon } from "@/components/ui/Icons";
import { Logo } from "@/components/ui/Logo";
import { dashboardPath } from "@/lib/auth";

const NAV_LINKS = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
  { label: "Roles", href: "#roles" },
  { label: "For owners", href: "#owners" },
  { label: "FAQ", href: "#faq" },
];

export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { status, user } = useAuth();

  const dashboardHref = user ? dashboardPath(user.role) : "/dashboard";

  // Close the mobile menu when the user presses Escape.
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  // No `inline-flex` here: the desktop links pair these classes with
  // `hidden sm:inline-flex`, and two display utilities would conflict.
  const primaryButtonClasses =
    "items-center gap-2 rounded-full bg-pitch-500 px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98]";

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-navy-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] w-full max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
        <a
          href="#top"
          aria-label="TurfBook — back to top"
          onClick={closeMenu}
          className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
        >
          <Logo />
        </a>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-mist-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {status === "loading" ? (
            <span
              aria-hidden
              className="hidden h-10 w-32 animate-pulse rounded-full bg-white/10 sm:block"
            />
          ) : user ? (
            <Link href={dashboardHref} className={`hidden sm:inline-flex ${primaryButtonClasses}`}>
              Dashboard
              <ArrowRightIcon className="size-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-mist-100 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 sm:inline-flex"
              >
                Log in
              </Link>
              <Link href="/register" className={`hidden sm:inline-flex ${primaryButtonClasses}`}>
                Get started
                <ArrowRightIcon className="size-4" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="grid size-11 place-items-center rounded-xl border border-white/10 bg-white/5 text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 lg:hidden"
          >
            {isMenuOpen ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation */}
      {isMenuOpen && (
        <div
          id="mobile-menu"
          className="border-t border-white/[0.06] bg-navy-950/95 px-5 pt-4 pb-6 backdrop-blur-xl lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className="rounded-xl px-4 py-3 text-base font-medium text-mist-200 transition hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </a>
            ))}

            <div className="mt-3 flex flex-col gap-2.5 border-t border-white/[0.06] pt-4">
              {status === "loading" ? (
                <span
                  aria-hidden
                  className="h-11 w-full animate-pulse rounded-full bg-white/10"
                />
              ) : user ? (
                <Link
                  href={dashboardHref}
                  onClick={closeMenu}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-pitch-500 px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400"
                >
                  Go to dashboard
                  <ArrowRightIcon className="size-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-pitch-500 px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400"
                  >
                    Get started
                    <ArrowRightIcon className="size-4" />
                  </Link>
                  <Link
                    href="/login"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10"
                  >
                    Log in
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
