import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  LayoutDashboardIcon,
} from "@/components/ui/Icons";

const OWNER_BENEFITS = [
  { label: "Publish your venue in minutes", icon: LayoutDashboardIcon },
  { label: "Control pricing, hours & visibility", icon: CalendarCheckIcon },
  { label: "Approve booking requests in one place", icon: CalendarCheckIcon },
];

export function OwnersCta() {
  return (
    <section id="owners" className="relative">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="relative overflow-hidden rounded-[2.25rem] bg-pitch-500 px-6 py-12 text-navy-950 sm:px-12 sm:py-14 lg:px-16 lg:py-16">
          {/* Decorative pitch-inspired rings */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-28 -right-24 size-[26rem] rounded-full border-[44px] border-navy-950/[0.06]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-36 -left-24 size-96 rounded-full border border-navy-950/10"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.28em] text-navy-950/70 uppercase">
                For turf owners
              </p>
              <h2 className="mt-4 font-display text-4xl leading-[0.93] font-extrabold tracking-tight uppercase sm:text-5xl lg:text-6xl">
                Own a turf? Turn empty hours into{" "}
                <span className="italic">full slots.</span>
              </h2>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-navy-950/80">
                Stop juggling phone calls and paper schedules. TurfBook gives
                you one dashboard to publish your venue, update prices and
                opening hours, and choose when you appear in the public
                directory. Publish hourly slots, approve booking requests and
                keep every game organised.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-navy-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-950 active:scale-[0.98] sm:text-base"
                >
                  Get started
                  <ArrowRightIcon className="size-4" />
                </Link>
                <Link
                  href="/dashboard/owner"
                  className="inline-flex items-center justify-center rounded-full border border-navy-950/25 px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:border-navy-950/50 hover:bg-navy-950/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-950 active:scale-[0.98] sm:text-base"
                >
                  Owner dashboard
                </Link>
              </div>
            </div>

            <ul className="space-y-3 rounded-3xl border border-navy-950/10 bg-navy-950/[0.06] p-4 backdrop-blur-sm sm:p-5">
              {OWNER_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;

                return (
                  <li
                    key={benefit.label}
                    className="flex items-center gap-4 rounded-2xl bg-navy-950/[0.07] px-4 py-4"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy-950 text-pitch-400">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-sm font-semibold sm:text-base">
                      {benefit.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
