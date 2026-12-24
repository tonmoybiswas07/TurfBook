"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  BookingDetailsSkeleton,
  InlineError,
  NoticeBanner,
} from "@/components/bookings/BookingStates";
import { SlotStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { TurfImage } from "@/components/turfs/TurfImage";
import { ErrorState } from "@/components/turfs/TurfStates";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  ClockIcon,
  LoaderIcon,
  MapPinIcon,
  ShieldCheckIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  createBooking,
  formatDateKey,
  formatSlotDuration,
  formatSlotTime,
  getPublicSlot,
  isPastDateKey,
  isValidSlotId,
  todayDateKey,
  type Slot,
} from "@/lib/bookings";
import {
  formatAddress,
  formatPrice,
  getPublicTurf,
  isSessionEndingError,
  isValidTurfId,
  type Turf,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type LoadErrorKind = "missing" | "notfound" | "other";

interface LoadError {
  kind: LoadErrorKind;
  message: string;
}

interface LoadState {
  requestKey: string;
  turf: Turf | null;
  slot: Slot | null;
  error: LoadError | null;
}

interface BookingConfirmProps {
  turfId: string;
  /** Comes from ?slotId=... on the booking route. */
  slotId: string;
}

/**
 * Booking confirmation page: shows the chosen slot, the server price and a
 * single confirm action. Only the slot id is sent — the API decides price,
 * player and initial "pending" status.
 */
export function BookingConfirm({ turfId, slotId }: BookingConfirmProps) {
  const { clearSession } = useAuth();
  const router = useRouter();
  const validIds = isValidTurfId(turfId) && isValidSlotId(slotId);

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    turf: null,
    slot: null,
    error: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<{
    message: string;
    conflict: boolean;
  } | null>(null);

  const requestKey = `${turfId}:${slotId}#${attempt}`;
  const loading = validIds && state.requestKey !== requestKey;

  useEffect(() => {
    if (!validIds) return;

    const controller = new AbortController();
    const key = `${turfId}:${slotId}#${attempt}`;

    async function loadBookingContext() {
      try {
        const [turf, slot] = await Promise.all([
          getPublicTurf(turfId, controller.signal),
          getPublicSlot(slotId, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setState({ requestKey: key, turf, slot, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (caught instanceof ApiError && caught.status === 404) {
          setState({
            requestKey: key,
            turf: null,
            slot: null,
            error: {
              kind: "notfound",
              message: caught.message || "This slot could not be found.",
            },
          });
          return;
        }

        setState({
          requestKey: key,
          turf: null,
          slot: null,
          error: {
            kind: "other",
            message:
              caught instanceof ApiError
                ? caught.message
                : "Couldn't load this slot. Please check your connection and try again.",
          },
        });
      }
    }

    void loadBookingContext();
    return () => controller.abort();
  }, [turfId, slotId, validIds, attempt]);

  async function handleConfirm() {
    if (submitting || !state.slot) return;

    setSubmitting(true);
    setFormError(null);

    try {
      const booking = await createBooking(state.slot.id);
      router.replace(
        `/dashboard/player/bookings/${encodeURIComponent(booking.id)}?notice=created`,
      );
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }

      if (caught instanceof ApiError && caught.status === 409) {
        setFormError({
          message:
            caught.message ||
            "This slot is no longer available. Please pick another slot.",
          conflict: true,
        });
        return;
      }

      setFormError({
        message:
          caught instanceof ApiError
            ? caught.message
            : "Couldn't send your booking request. Please try again.",
        conflict: false,
      });
      setSubmitting(false);
    }
  }

  if (!validIds) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-24">
        <ErrorState
          title="No slot selected"
          message="Open a turf page, choose an available slot and follow the Book slot button to continue."
        >
          <Link href="/turfs" className={PRIMARY_BUTTON}>
            Browse turfs
            <ArrowRightIcon className="size-4" />
          </Link>
        </ErrorState>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        <BookingDetailsSkeleton />
      </div>
    );
  }

  if (state.error) {
    const backHref =
      state.error.kind === "missing" ? "/turfs" : `/turfs/${turfId}`;
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-24">
        <ErrorState
          title={
            state.error.kind === "notfound"
              ? "Slot not found"
              : "Couldn't load this slot"
          }
          message={state.error.message}
          onRetry={
            state.error.kind === "other"
              ? () => setAttempt((value) => value + 1)
              : undefined
          }
        >
          <Link href={backHref} className={SECONDARY_BUTTON}>
            <ArrowLeftIcon className="size-4" />
            Back to turf
          </Link>
        </ErrorState>
      </div>
    );
  }

  if (!state.turf || !state.slot) return null;

  const turf = state.turf;
  const slot = state.slot;
  const dateLabel = formatDateKey(slot.date, { weekday: true });
  const backHref = `/turfs/${turf.id}?date=${slot.date}`;

  if (slot.turf.id !== turf.id) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16 sm:px-8 sm:py-24">
        <ErrorState
          title="Slot doesn't match this turf"
          message="The selected slot belongs to a different venue. Continue from the right turf page to book it."
        >
          <Link
            href={`/turfs/${slot.turf.id}/book?slotId=${slot.id}`}
            className={PRIMARY_BUTTON}
          >
            Continue with {slot.turf.name}
            <ArrowRightIcon className="size-4" />
          </Link>
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            Browse turfs
          </Link>
        </ErrorState>
      </div>
    );
  }

  const unavailableReason =
    slot.status !== "available"
      ? "This slot has already been booked or closed by the turf owner."
      : isPastDateKey(slot.date, todayDateKey())
        ? "This slot is on a past date and can no longer be booked."
        : null;

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 rounded-full py-1 text-sm font-medium text-mist-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
      >
        <ArrowLeftIcon className="size-4" />
        Back to {turf.name}
      </Link>

      <header className="mt-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
          <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
          Booking request
        </p>
        <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
          Confirm your booking
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
          Check the venue, date and price below. Sending the request reserves
          the slot while the turf owner reviews it.
        </p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-8">
        <div className="min-w-0 space-y-6">
          <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/60">
            <div className="relative aspect-[16/7] w-full bg-navy-800">
              <TurfImage
                src={turf.images[0]}
                alt={`${turf.name} photo`}
                className="h-full w-full"
                priority
              />
            </div>
            <div className="p-5 sm:p-7">
              <h2 className="font-display text-3xl leading-none font-bold tracking-wide break-words text-white uppercase">
                {turf.name}
              </h2>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-mist-300">
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                {formatAddress(turf.address)}
              </p>
              <p className="mt-2 text-sm text-mist-400">
                Managed by{" "}
                <span className="font-medium text-mist-200">
                  {turf.owner.name}
                </span>
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
                Slot details
              </h2>
              <SlotStatusBadge status={slot.status} />
            </div>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <CalendarCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                <div>
                  <dt className="text-xs text-mist-400">Date</dt>
                  <dd className="mt-0.5 font-medium text-white">{dateLabel}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <ClockIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                <div>
                  <dt className="text-xs text-mist-400">Time</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {formatSlotTime(slot)}
                    <span className="ml-2 text-xs font-normal text-mist-400">
                      {formatSlotDuration(slot)}
                    </span>
                  </dd>
                </div>
              </div>
            </dl>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-3xl border border-pitch-400/25 bg-navy-900/80 p-6 sm:p-7">
            <p className="font-mono text-[10px] tracking-[0.22em] text-pitch-300 uppercase">
              Price summary
            </p>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-mist-300">Slot price</dt>
                <dd className="font-medium text-white">
                  {formatPrice(slot.price)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-mist-300">Online payment</dt>
                <dd className="text-xs font-medium text-mist-200">
                  Pay from your booking page
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-white/10 pt-4">
                <dt className="font-medium text-white">Total</dt>
                <dd className="font-display text-3xl leading-none font-bold text-white">
                  {formatPrice(slot.price)}
                </dd>
              </div>
            </dl>

            <p className="mt-4 flex items-start gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-mist-300">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
              No payment is taken on this screen. The turf owner reviews your
              request, and you can pay securely online with Stripe Checkout from
              your booking page.
            </p>

            {formError ? (
              <div className="mt-5">
                <InlineError>{formError.message}</InlineError>
                {formError.conflict ? (
                  <Link
                    href={backHref}
                    className={`${SECONDARY_BUTTON} mt-3 w-full`}
                  >
                    <ArrowLeftIcon className="size-4" />
                    Pick another slot
                  </Link>
                ) : null}
              </div>
            ) : null}

            {unavailableReason ? (
              <div className="mt-5 space-y-3">
                <NoticeBanner tone="error">{unavailableReason}</NoticeBanner>
                <Link href={backHref} className={`${SECONDARY_BUTTON} w-full`}>
                  <ArrowLeftIcon className="size-4" />
                  Choose another slot
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={submitting || formError?.conflict === true}
                className={`${PRIMARY_BUTTON} mt-5 w-full py-3 text-base`}
              >
                {submitting ? (
                  <>
                    <LoaderIcon className="size-4 animate-spin" />
                    Sending request…
                  </>
                ) : (
                  <>
                    Send booking request
                    <ArrowRightIcon className="size-4" />
                  </>
                )}
              </button>
            )}

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-mist-400">
              <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0" />
              You can cancel a pending or approved booking from My bookings
              until the day of your slot.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
