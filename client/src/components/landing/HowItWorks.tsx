import {
  ClockIcon,
  CreditCardIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const STEPS = [
  {
    number: "01",
    title: "Find your turf",
    description:
      "Search the live directory by name, city or amenity, then filter by sport and hourly price to shortlist pitches.",
    icon: SearchIcon,
  },
  {
    number: "02",
    title: "Compare details",
    description:
      "Open any venue to check photos, sports, amenities, exact location, opening hours and price per hour.",
    icon: ClockIcon,
  },
  {
    number: "03",
    title: "Book & play",
    description:
      "Pick an open slot and send a booking request. The turf owner approves it, then you pay securely online through Stripe Checkout — your booking is confirmed the moment the payment is verified.",
    icon: CreditCardIcon,
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative py-20 sm:py-28">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="How it works"
          title={
            <>
              From searching to scoring in{" "}
              <span className="text-pitch-400">three steps.</span>
            </>
          }
          description="Finding a pitch should be as quick as kick-off. Browse venues, choose an open slot and get owner approval in a few taps."
        />

        <ol className="mt-12 grid gap-5 md:grid-cols-3 lg:mt-16">
          {STEPS.map((step) => {
            const Icon = step.icon;

            return (
              <li
                key={step.number}
                className="group relative overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/70 p-7 transition duration-300 hover:-translate-y-1 hover:border-pitch-400/40 hover:bg-navy-850 sm:p-8"
              >
                <span
                  aria-hidden
                  className="absolute -top-4 -right-2 font-display text-[7rem] leading-none font-extrabold text-white/[0.05] transition-colors group-hover:text-pitch-400/10"
                >
                  {step.number}
                </span>

                <div className="relative grid size-12 place-items-center rounded-2xl border border-pitch-400/25 bg-pitch-400/10 text-pitch-400">
                  <Icon className="size-6" />
                </div>

                <h3 className="relative mt-7 font-display text-3xl font-bold tracking-wide text-white uppercase">
                  {step.title}
                </h3>
                <p className="relative mt-3 text-sm leading-relaxed text-mist-300 sm:text-base">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
