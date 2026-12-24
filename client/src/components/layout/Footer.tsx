import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

const EXPLORE_LINKS = [
  { label: "Browse turfs", href: "/turfs" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "Roles", href: "/#roles" },
  { label: "FAQ", href: "/#faq" },
];

const OWNER_LINKS = [
  { label: "Why TurfBook", href: "/#owners" },
  { label: "Owner dashboard", href: "/dashboard/owner" },
  { label: "Create an account", href: "/register" },
  { label: "Build roadmap", href: "/#get-started" },
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-navy-950">
      <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-5 text-sm leading-relaxed text-mist-300">
              The home ground for your next game. TurfBook makes finding,
              booking and managing sports turfs simple for players, owners and
              admins — with secure online payments built in.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-pitch-400 uppercase">
              <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
              Stage 6 · Role dashboards &amp; admin management live
            </p>
          </div>

          <div>
            <h3 className="font-mono text-[11px] tracking-[0.25em] text-mist-400 uppercase">
              Explore
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-mist-300 transition-colors hover:text-pitch-300"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] tracking-[0.25em] text-mist-400 uppercase">
              For owners
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              {OWNER_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-mist-300 transition-colors hover:text-pitch-300"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-xs text-mist-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 TurfBook. All rights reserved.</p>
          <p>Built for players, owners and admins.</p>
        </div>
      </div>
    </footer>
  );
}
