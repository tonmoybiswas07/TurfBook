import Link from "next/link";
import { TurfImage } from "@/components/turfs/TurfImage";
import { ArrowRightIcon, ClockIcon, MapPinIcon } from "@/components/ui/Icons";
import {
  formatAddress,
  formatPrice,
  formatTimeRange,
  sportLabel,
  type Turf,
} from "@/lib/turfs";

/** Public directory card. The whole card links to the turf details page. */
export function TurfCard({ turf }: { turf: Turf }) {
  const visibleSports = turf.sports.slice(0, 3);
  const extraSports = turf.sports.length - visibleSports.length;

  return (
    <Link
      href={`/turfs/${turf.id}`}
      aria-label={`View details for ${turf.name}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/60 transition duration-200 hover:-translate-y-0.5 hover:border-pitch-400/40 hover:bg-navy-900/90 hover:shadow-[0_24px_50px_-30px_rgba(16,185,129,0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-navy-800">
        <TurfImage
          src={turf.images[0]}
          alt=""
          className="h-full w-full transition duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-navy-950/85 to-transparent" />
        <span className="absolute right-3 bottom-3 rounded-full border border-white/15 bg-navy-950/85 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur">
          {formatPrice(turf.pricePerHour)}
          <span className="text-xs font-normal text-mist-300"> / hr</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap gap-1.5">
          {visibleSports.map((sport) => (
            <span
              key={sport}
              className="rounded-full border border-pitch-400/25 bg-pitch-400/10 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-pitch-200 uppercase"
            >
              {sportLabel(sport)}
            </span>
          ))}
          {extraSports > 0 ? (
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-mist-300 uppercase">
              +{extraSports}
            </span>
          ) : null}
        </div>

        <h3 className="mt-3 font-display text-[1.7rem] leading-none font-bold tracking-wide text-white uppercase transition-colors group-hover:text-pitch-200">
          {turf.name}
        </h3>

        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-mist-300">
          {turf.description || "A verified sports venue on TurfBook."}
        </p>

        <div className="flex-1" />

        <dl className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4 text-sm text-mist-300">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Address</dt>
            <MapPinIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
            <dd className="line-clamp-2">{formatAddress(turf.address)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Opening hours</dt>
            <ClockIcon className="size-4 shrink-0 text-pitch-400" />
            <dd>{formatTimeRange(turf.openTime, turf.closeTime)}</dd>
          </div>
        </dl>

        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-pitch-300 group-hover:text-pitch-200">
          View details
          <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
