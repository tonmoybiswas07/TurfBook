import {
  CheckIcon,
  LayoutDashboardIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const ROLES = [
  {
    name: "Player",
    tagline: "Play more. Plan less.",
    description:
      "Find a pitch that fits your squad, compare venue details and get ready for game day.",
    icon: UsersIcon,
    points: [
      "Discover active turfs by sport, city and price",
      "Compare amenities, hours and hourly rates",
      "Book open slots and track requests live",
    ],
    accent: "green",
  },
  {
    name: "Turf Owner",
    tagline: "Run a smarter venue.",
    description:
      "Turn idle hours into booked games with tools that handle the busywork.",
    icon: LayoutDashboardIcon,
    points: [
      "Publish turfs with photos, sports and pricing",
      "Edit details and toggle public visibility anytime",
      "Manage hourly slots and approve booking requests",
    ],
    accent: "light",
  },
  {
    name: "Admin",
    tagline: "Keep the game fair.",
    description:
      "Oversee the whole platform with clear, simple controls and full visibility.",
    icon: ShieldCheckIcon,
    points: [
      "Review and manage every turf listing",
      "Edit any venue or hide it from the directory",
      "Oversee slots and every booking across TurfBook",
    ],
    accent: "blue",
  },
] as const;

// Literal class names so Tailwind can detect them when scanning the source.
const ACCENTS = {
  green: {
    glow: "from-pitch-400/[0.16]",
    badge: "border-pitch-400/30 bg-pitch-400/10 text-pitch-300",
    icon: "bg-pitch-500 text-navy-950",
  },
  light: {
    glow: "from-white/[0.08]",
    badge: "border-white/15 bg-white/5 text-mist-200",
    icon: "bg-mist-100 text-navy-950",
  },
  blue: {
    glow: "from-navy-600/30",
    badge: "border-navy-600/60 bg-navy-600/25 text-mist-200",
    icon: "bg-navy-600 text-white",
  },
} as const;

export function Roles() {
  return (
    <section id="roles" className="relative py-20 sm:py-28">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Built for every role"
          title={
            <>
              One pitch. Three ways to{" "}
              <span className="text-pitch-400">play the game.</span>
            </>
          }
          description="TurfBook is designed around three distinct roles, each with a focused experience that makes their part of the game easier."
        />

        <div className="mt-12 grid gap-5 lg:mt-16 lg:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = role.icon;
            const accent = ACCENTS[role.accent];

            return (
              <article
                key={role.name}
                className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/70 p-7 transition duration-300 hover:-translate-y-1 hover:border-white/20 sm:p-8"
              >
                <div
                  aria-hidden
                  className={`pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b ${accent.glow} to-transparent`}
                />

                <div className="relative flex items-center justify-between gap-3">
                  <span
                    className={`grid size-12 place-items-center rounded-2xl ${accent.icon}`}
                  >
                    <Icon className="size-6" />
                  </span>
                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-[10px] font-medium tracking-[0.2em] uppercase ${accent.badge}`}
                  >
                    {role.name}
                  </span>
                </div>

                <h3 className="relative mt-7 font-display text-3xl leading-[0.95] font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                  {role.tagline}
                </h3>
                <p className="relative mt-3 text-sm leading-relaxed text-mist-300">
                  {role.description}
                </p>

                <ul className="relative mt-6 space-y-3 border-t border-white/[0.08] pt-6 text-sm text-mist-200">
                  {role.points.map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pitch-400/15 text-pitch-400">
                        <CheckIcon className="size-3.5" />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
