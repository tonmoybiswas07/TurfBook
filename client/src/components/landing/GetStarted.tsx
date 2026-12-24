import Link from "next/link";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const STAGES = [
  {
    number: "01",
    title: "Foundation",
    status: "Live now",
    state: "live",
    description: "The platform groundwork — built, documented and tested.",
    items: [
      "Next.js, Tailwind CSS & TypeScript client",
      "Express, MongoDB & Zod-powered API",
      "Health check, CORS & environment setup",
    ],
  },
  {
    number: "02",
    title: "Accounts & Access",
    status: "Live now",
    state: "live",
    description: "Secure sign-in for every role, backed by real data models.",
    items: [
      "Player, owner & admin accounts",
      "Email/password and Google sign-in",
      "Five MongoDB models with role-protected routes",
    ],
  },
  {
    number: "03",
    title: "Turfs & Directory",
    status: "Live now",
    state: "live",
    description: "A public venue directory and simple tools to run every listing.",
    items: [
      "Search, filters, sorting & pagination",
      "Detailed pages with photos & amenities",
      "Owner & admin turf CRUD with visibility control",
    ],
  },
  {
    number: "04",
    title: "Slots & Bookings",
    status: "Live now",
    state: "live",
    description: "The full booking loop, from open slot to confirmed game.",
    items: [
      "Owner slot management with overlap protection",
      "Player booking requests, approvals & cancellations",
      "Admin booking overview with full history",
    ],
  },
  {
    number: "05",
    title: "Payments",
    status: "Live now",
    state: "live",
    description: "Stripe Checkout in test mode, confirmed by signed webhooks.",
    items: [
      "Pay now button that opens Stripe Checkout",
      "Server-verified payments — redirects are never trusted",
      "Player payment history and admin payment records",
    ],
  },
  {
    number: "06",
    title: "Dashboards & Admin",
    status: "Live now",
    state: "live",
    description: "Live role dashboards and full admin user management.",
    items: [
      "Player, owner & admin stats counted from MongoDB",
      "Charts, recent activity and role-specific quick actions",
      "Admin user search, role changes and block/unblock",
    ],
  },
] as const;

const STATUS_STYLES = {
  live: "bg-pitch-400 text-navy-950",
  next: "border border-pitch-400/40 text-pitch-300",
  planned: "border border-white/10 text-mist-400",
} as const;

const CARD_STYLES = {
  live: "border-pitch-400/45 bg-pitch-400/[0.07] shadow-[0_0_60px_-20px_rgba(16,185,129,0.45)]",
  next: "border-white/[0.08] bg-navy-900/60",
  planned: "border-white/[0.08] bg-navy-900/60",
} as const;

export function GetStarted() {
  return (
    <section
      id="get-started"
      className="relative overflow-hidden border-t border-white/[0.06] pt-16 pb-20 sm:pt-20 sm:pb-28"
    >
      <div aria-hidden className="hero-glow absolute inset-0 opacity-80" />

      <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          align="center"
          eyebrow="Get started"
          title={
            <>
              Ready for <span className="text-pitch-400">kickoff?</span>
            </>
          }
          description="TurfBook is rolling out in focused stages. Every stage below is live today."
        />

        <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:mt-16">
          {STAGES.map((stage) => (
            <li
              key={stage.number}
              className={`flex flex-col rounded-3xl border p-7 sm:p-8 ${CARD_STYLES[stage.state]}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] tracking-[0.25em] text-mist-400 uppercase">
                  Stage {stage.number}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase ${STATUS_STYLES[stage.state]}`}
                >
                  {stage.state === "live" && (
                    <span aria-hidden className="size-1.5 rounded-full bg-navy-950" />
                  )}
                  {stage.status}
                </span>
              </div>

              <h3 className="mt-5 font-display text-3xl font-bold tracking-wide text-white uppercase">
                {stage.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-mist-300">
                {stage.description}
              </p>

              <ul className="mt-6 space-y-2.5 border-t border-white/[0.08] pt-5 text-sm text-mist-200">
                {stage.items.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckIcon
                      className={`mt-0.5 size-4 shrink-0 ${
                        stage.state === "live" ? "text-pitch-400" : "text-mist-400"
                      }`}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pitch-500 px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98] sm:w-auto"
          >
            Create your account
            <ArrowRightIcon className="size-4" />
          </Link>
          <Link
            href="/turfs"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.98] sm:w-auto"
          >
            Browse turfs
          </Link>
        </div>
      </div>
    </section>
  );
}
