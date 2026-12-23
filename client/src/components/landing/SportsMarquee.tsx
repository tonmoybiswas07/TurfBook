import { SparkIcon } from "@/components/ui/Icons";

const SPORTS = [
  "Football",
  "Cricket",
  "Badminton",
  "Tennis",
  "Basketball",
  "Pickleball",
  "Volleyball",
];

/**
 * Green ticker strip listing the sports TurfBook is built for.
 * The list is rendered twice so the CSS marquee loops seamlessly.
 */
export function SportsMarquee() {
  return (
    <section
      aria-label="Sports supported by TurfBook"
      className="overflow-hidden border-b border-white/[0.06] bg-pitch-500 py-4"
    >
      <div className="marquee-track flex w-max">
        {[0, 1].map((copyIndex) => (
          <div
            key={copyIndex}
            aria-hidden={copyIndex === 1}
            className="flex shrink-0 items-center gap-8 pr-8"
          >
            {SPORTS.map((sport) => (
              <div key={sport} className="flex items-center gap-8">
                <span className="font-display text-2xl font-extrabold tracking-wide text-navy-950 uppercase italic sm:text-3xl">
                  {sport}
                </span>
                <SparkIcon className="size-4 shrink-0 text-navy-950/70" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
