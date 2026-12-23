"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TurfSlots } from "@/components/bookings/TurfSlots";
import { TurfImage } from "@/components/turfs/TurfImage";
import { ErrorState, TurfDetailsSkeleton } from "@/components/turfs/TurfStates";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  CheckIcon,
  ClockIcon,
  MapPinIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  formatAddress,
  formatDate,
  formatPrice,
  formatTimeRange,
  getPublicTurf,
  isValidTurfId,
  sportLabel,
  type Turf,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type DetailsError =
  | { kind: "notfound"; message: string }
  | { kind: "other"; message: string };

interface DetailsState {
  requestKey: string;
  turf: Turf | null;
  error: DetailsError | null;
}

/** Public details page for one active turf. */
export function TurfDetails({
  id,
  initialDate,
}: {
  id: string;
  initialDate?: string;
}) {
  const isValidId = isValidTurfId(id);
  const [attempt, setAttempt] = useState(0);
  const [activeImage, setActiveImage] = useState(0);
  const [state, setState] = useState<DetailsState>({
    requestKey: "",
    turf: null,
    error: null,
  });

  const requestKey = `${id}#${attempt}`;
  const loading = isValidId && state.requestKey !== requestKey;

  useEffect(() => {
    if (!isValidId) return;

    const controller = new AbortController();
    const key = `${id}#${attempt}`;

    async function loadTurf() {
      try {
        const turf = await getPublicTurf(id, controller.signal);
        if (controller.signal.aborted) return;
        setState({ requestKey: key, turf, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (caught instanceof ApiError && caught.status === 404) {
          setState({
            requestKey: key,
            turf: null,
            error: {
              kind: "notfound",
              message: caught.message || "Turf not found.",
            },
          });
          return;
        }

        setState({
          requestKey: key,
          turf: null,
          error: {
            kind: "other",
            message:
              caught instanceof ApiError
                ? caught.message
                : "Couldn't load this turf. Please check your connection and try again.",
          },
        });
      }
    }

    void loadTurf();
    return () => controller.abort();
  }, [id, isValidId, attempt]);

  if (loading) {
    return <TurfDetailsSkeleton />;
  }

  const error = isValidId ? state.error : { kind: "notfound" as const, message: "Turf not found." };

  if (error?.kind === "notfound") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-24">
        <div className="rounded-3xl border border-white/[0.08] bg-navy-900/70 p-8 text-center sm:p-12">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl border border-pitch-400/25 bg-pitch-400/10 text-pitch-400">
            <MapPinIcon className="size-6" />
          </span>
          <p className="mt-5 font-mono text-[11px] tracking-[0.22em] text-mist-400 uppercase">
            404 · Turf unavailable
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none font-bold tracking-wide text-white uppercase sm:text-5xl">
            Turf not found
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-mist-300">
            This turf may have been removed or hidden by its owner. Explore the
            directory to find another pitch for your next game.
          </p>
          <Link href="/turfs" className={`${PRIMARY_BUTTON} mt-7`}>
            Browse turfs
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (error || !state.turf) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-24">
        <ErrorState
          title="Couldn't load this turf"
          message={error?.message ?? "Please try again."}
          onRetry={() => setAttempt((value) => value + 1)}
        >
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            <ArrowLeftIcon className="size-4" />
            Back to turfs
          </Link>
        </ErrorState>
      </div>
    );
  }

  const turf = state.turf;
  const images = turf.images.filter((src) => src.trim().length > 0);
  const safeImageIndex = Math.min(activeImage, Math.max(images.length - 1, 0));
  const activeSrc = images[safeImageIndex];

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/turfs"
          className="inline-flex items-center gap-2 rounded-full py-1 text-sm font-medium text-mist-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
        >
          <ArrowLeftIcon className="size-4" />
          Back to all turfs
        </Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3 py-1 font-mono text-[10px] tracking-[0.18em] text-pitch-300 uppercase">
          <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
          Verified listing
        </span>
      </div>

      <header className="mt-6">
        <div className="flex flex-wrap gap-1.5">
          {turf.sports.map((sport) => (
            <span
              key={sport}
              className="rounded-full border border-pitch-400/25 bg-pitch-400/10 px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-pitch-200 uppercase"
            >
              {sportLabel(sport)}
            </span>
          ))}
        </div>
        <h1 className="mt-4 font-display text-5xl leading-[0.92] font-extrabold tracking-tight break-words text-white uppercase sm:text-6xl">
          {turf.name}
        </h1>
        <p className="mt-3 flex items-start gap-2 text-base leading-relaxed text-mist-300">
          <MapPinIcon className="mt-1 size-4 shrink-0 text-pitch-400" />
          {formatAddress(turf.address)}
        </p>
      </header>

      <TurfSlots turf={turf} initialDate={initialDate} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-10">
        <div className="min-w-0 space-y-6">
          <section aria-label="Turf photos">
            <div className="aspect-[16/10] overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-800">
              <TurfImage
                src={activeSrc}
                alt={`${turf.name} photo ${safeImageIndex + 1}`}
                className="h-full w-full"
                priority
              />
            </div>

            {images.length > 1 ? (
              <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                {images.map((src, index) => (
                  <button
                    key={`${src}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`Show photo ${index + 1} of ${images.length}`}
                    aria-pressed={index === safeImageIndex}
                    className={`aspect-[4/3] overflow-hidden rounded-xl border-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                      index === safeImageIndex
                        ? "border-pitch-400 opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <TurfImage src={src} alt="" className="h-full w-full" />
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6 sm:p-8">
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              About this turf
            </h2>
            <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-mist-200 sm:text-base">
              {turf.description ||
                "This venue hasn't added a description yet. Check the sports, amenities and opening hours below for the essentials."}
            </p>
          </section>

          <div className="grid gap-6 sm:grid-cols-2">
            <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6">
              <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
                Sports
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {turf.sports.map((sport) => (
                  <li
                    key={sport}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-mist-100"
                  >
                    {sportLabel(sport)}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6">
              <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
                Amenities
              </h2>
              {turf.amenities.length > 0 ? (
                <ul className="mt-4 space-y-2.5 text-sm text-mist-200">
                  {turf.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pitch-400/15 text-pitch-400">
                        <CheckIcon className="size-3" />
                      </span>
                      {amenity}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-mist-400">
                  No extra amenities have been listed for this venue yet.
                </p>
              )}
            </section>
          </div>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6 sm:p-8">
            <h2 className="flex items-center gap-2.5 font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              <MapPinIcon className="size-5 text-pitch-400" />
              Location
            </h2>
            <address className="mt-4 text-sm leading-relaxed text-mist-200 not-italic sm:text-base">
              <span className="block font-medium text-white">
                {turf.address.line}
              </span>
              <span className="mt-1 block">
                {turf.address.city}
                {turf.address.state ? `, ${turf.address.state}` : ""}
                {turf.address.pincode ? ` ${turf.address.pincode}` : ""}
              </span>
            </address>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-3xl border border-pitch-400/25 bg-navy-900/80 p-6 sm:p-7">
            <p className="font-mono text-[10px] tracking-[0.22em] text-pitch-300 uppercase">
              Price
            </p>
            <p className="mt-2 flex flex-wrap items-baseline gap-1.5">
              <span className="font-display text-5xl leading-none font-bold text-white">
                {formatPrice(turf.pricePerHour)}
              </span>
              <span className="text-sm text-mist-300">/ hour</span>
            </p>

            <dl className="mt-6 space-y-4 border-t border-white/[0.08] pt-5 text-sm">
              <div className="flex items-start gap-3">
                <ClockIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                <div>
                  <dt className="text-xs text-mist-400">Opening hours</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {formatTimeRange(turf.openTime, turf.closeTime)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <UsersIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                <div>
                  <dt className="text-xs text-mist-400">Managed by</dt>
                  <dd className="mt-0.5 font-medium break-words text-white">
                    {turf.owner.name}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                <div>
                  <dt className="text-xs text-mist-400">Listed on</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {formatDate(turf.createdAt)}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-6 rounded-2xl border border-pitch-400/25 bg-pitch-400/[0.07] p-4">
              <p className="font-mono text-[10px] tracking-[0.18em] text-pitch-300 uppercase">
                Ready to play?
              </p>
              <p className="mt-2 text-sm leading-relaxed text-mist-300">
                Pick an open slot above, send a request and the turf owner will
                confirm it.
              </p>
            </div>

            <a href="#slots" className={`${PRIMARY_BUTTON} mt-4 w-full`}>
              <CalendarCheckIcon className="size-4" />
              Choose a slot
            </a>

            <Link href="/turfs" className={`${SECONDARY_BUTTON} mt-3 w-full`}>
              Browse more turfs
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
