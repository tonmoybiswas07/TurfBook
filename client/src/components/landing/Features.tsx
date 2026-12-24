import {
  CalendarCheckIcon,
  LayoutDashboardIcon,
  MapPinIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const FEATURES = [
  {
    title: "Verified turf listings",
    description:
      "Every active venue shows real photos, location, sports and hourly pricing — what you see is what you play on.",
    icon: ShieldCheckIcon,
  },
  {
    title: "Smart search & filters",
    description:
      "Search by name, area or amenity and narrow results by city, sport and price range.",
    icon: SearchIcon,
  },
  {
    title: "Detailed venue pages",
    description:
      "Check opening hours, amenities, photo gallery and location on one clear page before choosing.",
    icon: MapPinIcon,
  },
  {
    title: "Owner dashboard",
    description:
      "Publish turfs, update pricing and hours, add photos and switch listings between public and hidden.",
    icon: LayoutDashboardIcon,
  },
  {
    title: "Admin oversight",
    description:
      "Admins can search, filter, edit or remove any listing across TurfBook from one dashboard.",
    icon: UsersIcon,
  },
  {
    title: "Live slots & booking requests",
    description:
      "Owners publish hourly slots, players request open ones and owners approve or reject — with overlap and double-booking protection.",
    icon: CalendarCheckIcon,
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
          description="The turf directory, owner tools, slot bookings, Stripe test payments, live dashboards and admin user management are all live today."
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
