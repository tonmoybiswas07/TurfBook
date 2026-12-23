import {
  ClockIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  ShieldCheckIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const FEATURES = [
  {
    title: "Live availability",
    description:
      "See which slots are open across turfs before you leave home — no calls, no guesswork.",
    icon: ClockIcon,
  },
  {
    title: "Instant confirmation",
    description:
      "Book in a few taps and get your slot secured on the spot.",
    icon: ZapIcon,
  },
  {
    title: "Secure Stripe checkout",
    description:
      "Pay online through Stripe with the cards and digital wallets you already trust.",
    icon: CreditCardIcon,
  },
  {
    title: "Verified turfs",
    description:
      "Every venue is reviewed, so the pitch you see is the pitch you get.",
    icon: ShieldCheckIcon,
  },
  {
    title: "Owner dashboard",
    description:
      "Publish slots, set prices and manage bookings from one simple place.",
    icon: LayoutDashboardIcon,
  },
  {
    title: "Role-based access",
    description:
      "Players, owners and admins each get the right tools — nothing more, nothing less.",
    icon: UsersIcon,
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="relative overflow-hidden border-y border-white/[0.06] bg-navy-900/40 py-20 sm:py-28"
    >
      <div
        aria-hidden
        className="bg-pitch-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_0%,black,transparent)]"
      />

      <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Why TurfBook"
          title={
            <>
              Everything you need to{" "}
              <span className="text-pitch-400">get on the pitch.</span>
            </>
          }
          description="One platform for discovering turfs, filling slots and keeping every booking organised — for players, owners and admins alike."
        />

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;

            return (
              <li
                key={feature.title}
                className="group rounded-2xl border border-white/[0.08] bg-navy-950/60 p-6 transition duration-300 hover:-translate-y-0.5 hover:border-pitch-400/35 hover:bg-navy-900 sm:p-7"
              >
                <div className="grid size-11 place-items-center rounded-xl border border-pitch-400/20 bg-pitch-400/10 text-pitch-400 transition-colors group-hover:bg-pitch-400 group-hover:text-navy-950">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold tracking-wide text-white uppercase">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-mist-300">
                  {feature.description}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
