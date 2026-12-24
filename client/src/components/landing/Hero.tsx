import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "@/components/ui/Icons";
import { PitchIllustration } from "./PitchIllustration";

const HERO_HIGHLIGHTS = [
  "Verified turf listings",
  "Live slot availability",
  "Owner approval on every booking",
];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      {/* Background layers: pitch grid + green/navy floodlight glow */}
      <div
        aria-hidden
        className="bg-pitch-grid absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_35%,black,transparent)]"
      />
      <div aria-hidden className="hero-glow absolute inset-0" />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-14 px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:pt-24 lg:pb-28">
        {/* Copy */}
        <div className="lg:col-span-7">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-4 py-1.5 font-mono text-[10px] font-medium tracking-[0.22em] text-pitch-300 uppercase sm:text-[11px]">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Turf booking, simplified
          </p>

          <h1 className="mt-6 font-display text-5xl leading-[0.9] font-extrabold tracking-tight text-white uppercase sm:text-7xl lg:text-[5.5rem] xl:text-[6.25rem]">
            Find your turf.
            <span className="block text-pitch-400 italic">Book your game.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-mist-300 sm:text-lg">
            TurfBook connects players with verified sports turfs nearby — pick
            an open slot, send a request and let the owner confirm. Owners get
            one dashboard for turfs, slots and bookings, and players pay
            securely online with Stripe Checkout.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/turfs"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-pitch-500 px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98] sm:text-base"
            >
              Browse turfs
              <ArrowRightIcon className="size-4" />
            </Link>
            <a
              href="#owners"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.98] sm:text-base"
            >
              I own a turf
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-mist-300">
            {HERO_HIGHLIGHTS.map((highlight) => (
              <li key={highlight} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-pitch-400" />
                {highlight}
              </li>
            ))}
          </ul>
        </div>

        {/* Pitch preview illustration */}
        <div className="relative lg:col-span-5">
          <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
            <div
              aria-hidden
              className="absolute top-1/2 left-1/2 size-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-pitch-500/25 blur-[90px]"
            />

            <div className="relative">
              <div className="rounded-[2rem] border border-white/10 bg-navy-900/80 p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.85)] backdrop-blur">
                <div className="flex items-center justify-between px-3 pt-1.5 pb-3">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] text-mist-300 uppercase">
                    <span aria-hidden className="size-2 rounded-full bg-pitch-400" />
                    Pitch preview
                  </span>
                  <span className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.18em] text-mist-400 uppercase">
                    Match ready
                  </span>
                </div>

                <PitchIllustration className="h-auto w-full rounded-3xl" />
              </div>

              {/* Floating feature callouts (decorative) */}
              <div
                aria-hidden
                className="float-card absolute top-24 -left-3 hidden items-center gap-3 rounded-2xl bg-white p-3.5 pr-5 text-navy-950 shadow-2xl sm:flex lg:-left-8"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-pitch-500 text-navy-950">
                  <SearchIcon className="size-5" />
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-bold">Live turf directory</span>
                  <span className="block text-xs font-medium text-navy-700">
                    Search by sport and city.
                  </span>
                </span>
              </div>

              <div
                aria-hidden
                className="float-card float-card-delayed absolute -right-2 -bottom-6 hidden items-center gap-3 rounded-2xl border border-white/10 bg-navy-950/95 p-3.5 pr-5 shadow-2xl backdrop-blur sm:flex lg:-right-6"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-pitch-400/15 text-pitch-400">
                  <ShieldCheckIcon className="size-5" />
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-bold text-white">
                    Verified turfs
                  </span>
                  <span className="block text-xs font-medium text-mist-300">
                    Quality you can trust.
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
