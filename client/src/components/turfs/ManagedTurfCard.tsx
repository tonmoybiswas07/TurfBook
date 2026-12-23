import Link from "next/link";
import { TurfImage } from "@/components/turfs/TurfImage";
import {
  ClockIcon,
  EyeIcon,
  MapPinIcon,
  PencilIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import type { UserRole } from "@/lib/auth";
import {
  formatAddress,
  formatPrice,
  formatTimeRange,
  sportLabel,
  type Turf,
} from "@/lib/turfs";
import { DANGER_OUTLINE_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

interface ManagedTurfCardProps {
  turf: Turf;
  /** Which dashboard this card lives in — used for the Edit link. */
  role: Extract<UserRole, "owner" | "admin">;
  onDelete: (turf: Turf) => void;
}

/** One row in the owner/admin turf management list. */
export function ManagedTurfCard({ turf, role, onDelete }: ManagedTurfCardProps) {
  const editHref = `/dashboard/${role}/turfs/${turf.id}/edit`;

  return (
    <article className="flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-4 transition hover:border-white/15 sm:p-5 lg:flex-row lg:items-center">
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-navy-800 lg:aspect-[4/3] lg:w-44">
        <TurfImage src={turf.images[0]} alt="" className="h-full w-full" />
        <span
          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase backdrop-blur ${
            turf.isActive
              ? "border-pitch-400/35 bg-navy-950/80 text-pitch-200"
              : "border-white/15 bg-navy-950/85 text-mist-300"
          }`}
        >
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${
              turf.isActive ? "bg-pitch-400" : "bg-mist-400"
            }`}
          />
          {turf.isActive ? "Active · public" : "Hidden · private"}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="font-display text-2xl leading-none font-bold tracking-wide break-words text-white uppercase sm:text-[1.7rem]">
            {turf.name}
          </h3>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-sm font-semibold text-white">
            {formatPrice(turf.pricePerHour)}
            <span className="text-xs font-normal text-mist-400"> / hr</span>
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {turf.sports.map((sport) => (
            <span
              key={sport}
              className="rounded-full border border-pitch-400/25 bg-pitch-400/10 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-pitch-200 uppercase"
            >
              {sportLabel(sport)}
            </span>
          ))}
        </div>

        <dl className="mt-3.5 grid gap-2 text-sm text-mist-300 sm:grid-cols-2">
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
          {role === "admin" ? (
            <div className="flex items-center gap-2 sm:col-span-2">
              <dt className="sr-only">Owner</dt>
              <UsersIcon className="size-4 shrink-0 text-pitch-400" />
              <dd>
                Owned by <span className="font-medium text-mist-100">{turf.owner.name}</span>
              </dd>
            </div>
          ) : null}
        </dl>

        {!turf.isActive ? (
          <p className="mt-3 text-xs leading-relaxed text-mist-400">
            Hidden from the public directory. Switch visibility on in Edit to
            publish it again.
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
        <Link href={editHref} className={`${SECONDARY_BUTTON} px-4 py-2`}>
          <PencilIcon className="size-4" />
          Edit
        </Link>
        {turf.isActive ? (
          <Link
            href={`/turfs/${turf.id}`}
            aria-label={`View ${turf.name} in the public directory`}
            className={`${SECONDARY_BUTTON} px-4 py-2`}
          >
            <EyeIcon className="size-4" />
            View
          </Link>
        ) : null}
        <button
          type="button"
          onClick={() => onDelete(turf)}
          aria-label={`Delete ${turf.name}`}
          className={`${DANGER_OUTLINE_BUTTON} px-4 py-2`}
        >
          <TrashIcon className="size-4" />
          Delete
        </button>
      </div>
    </article>
  );
}
