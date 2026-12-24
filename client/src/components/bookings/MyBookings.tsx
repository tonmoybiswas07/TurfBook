"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  BookingListSkeleton,
  NoticeBanner,
} from "@/components/bookings/BookingStates";
import { BookingStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { TurfImage } from "@/components/turfs/TurfImage";
import { EmptyState, ErrorState } from "@/components/turfs/TurfStates";
import { Pagination } from "@/components/turfs/Pagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  MapPinIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_META,
  bookingFiltersToHref,
  canCancelBooking,
  canPayForBooking,
  cancelBooking,
  formatDateKey,
  formatSlotTime,
  getMyBookings,
  parseBookingFilters,
  todayDateKey,
  type Booking,
  type BookingListData,
  type BookingStatus,
} from "@/lib/bookings";
import {
  formatAddress,
  formatPrice,
  isSessionEndingError,
} from "@/lib/turfs";
import {
  DANGER_OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/lib/ui";

interface LoadState {
  requestKey: string;
  data: BookingListData | null;
  error: string | null;
}

/**
 * Player "My bookings" list with status summary, URL filters, pagination and
 * cancellation of pending/approved bookings.
 * Wrap in <Suspense> — reads filters from the URL with useSearchParams.
 */
export function MyBookings() {
  const { clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const queryKey = `my-bookings:${queryString}`;
  const basePath = "/dashboard/player/bookings";

  const filters = useMemo(
    () => parseBookingFilters(new URLSearchParams(queryString)),
    [queryString],
  );

  const [todayKey] = useState(() => todayDateKey());
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const requestKey = `${queryKey}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `${queryKey}#${attempt}`;

    async function loadBookings() {
      try {
        const result = await getMyBookings(filters, controller.signal);
        if (controller.signal.aborted) return;

        if (
          filters.page > 1 &&
          result.bookings.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            bookingFiltersToHref(basePath, {
              ...filters,
              page: result.pagination.totalPages,
            }),
          );
          return;
        }

        setState({ requestKey: key, data: result, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (isSessionEndingError(caught)) {
          clearSession();
          return;
        }

        setState({
          requestKey: key,
          data: null,
          error:
            caught instanceof ApiError
              ? caught.message
              : "Couldn't load your bookings. Please check your connection and try again.",
        });
      }
    }

    void loadBookings();
    return () => controller.abort();
  }, [filters, queryKey, attempt, basePath, clearSession, router]);

  function openCancelDialog(booking: Booking) {
    setCancelError(null);
    setCancelTarget(booking);
  }

  function closeCancelDialog() {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelError(null);
  }

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;

    setCancelling(true);
    setCancelError(null);

    try {
      const updated = await cancelBooking(cancelTarget.id);
      setCancelTarget(null);
      setActionMessage(
        `Booking for ${updated.turf.name} was cancelled. The slot is available again.`,
      );
      setAttempt((value) => value + 1);
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }

      if (caught instanceof ApiError && caught.status === 409) {
        setAttempt((value) => value + 1);
      }

      setCancelError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't cancel this booking. Please try again.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const summary = data?.summary ?? null;
  const total = data?.pagination.total ?? 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 5 · Player bookings
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            My bookings
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            Track every slot you have requested, see the owner&apos;s decision
            and cancel when plans change.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/turfs" className={PRIMARY_BUTTON}>
            <SearchIcon className="size-4" />
            Find a slot
          </Link>
        </div>
      </header>

      {actionMessage ? (
        <NoticeBanner onDismiss={() => setActionMessage(null)}>
          {actionMessage}
        </NoticeBanner>
      ) : null}

      <section aria-label="Booking summary">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                aria-hidden
                className="h-[82px] animate-pulse rounded-2xl border border-white/[0.08] bg-white/[0.05]"
              />
            ))}
            <span className="sr-only">Loading booking summary…</span>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Link
              href={bookingFiltersToHref(basePath, { ...filters, status: "all", page: 1 })}
              aria-current={filters.status === "all" ? "true" : undefined}
              className={`rounded-2xl border px-4 py-3.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                filters.status === "all"
                  ? "border-pitch-400/45 bg-pitch-400/10"
                  : "border-white/[0.08] bg-navy-900/60 hover:border-white/20 hover:bg-white/[0.04]"
              }`}
            >
              <span className="block font-display text-3xl leading-none font-bold text-white">
                {summary.total}
              </span>
              <span className="mt-1.5 block font-mono text-[10px] tracking-[0.16em] text-mist-300 uppercase">
                All bookings
              </span>
            </Link>
            {BOOKING_STATUSES.map((status: BookingStatus) => {
              const active = filters.status === status;
              return (
                <Link
                  key={status}
                  href={bookingFiltersToHref(basePath, {
                    ...filters,
                    status,
                    page: 1,
                  })}
                  aria-current={active ? "true" : undefined}
                  className={`rounded-2xl border px-4 py-3.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                    active
                      ? "border-pitch-400/45 bg-pitch-400/10"
                      : "border-white/[0.08] bg-navy-900/60 hover:border-white/20 hover:bg-white/[0.04]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className={`size-1.5 rounded-full ${BOOKING_STATUS_META[status].dotClassName}`}
                    />
                    <span className="font-display text-3xl leading-none font-bold text-white">
                      {summary[status]}
                    </span>
                  </span>
                  <span className="mt-1.5 block font-mono text-[10px] tracking-[0.16em] text-mist-300 uppercase">
                    {BOOKING_STATUS_META[status].label}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      <section aria-label="Booking list">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              {filters.status === "all"
                ? "All requests"
                : `${BOOKING_STATUS_META[filters.status].label} bookings`}
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-mist-300"
            >
              {loading
                ? "Loading bookings…"
                : error
                  ? "Couldn't load bookings."
                  : `${total} booking${total === 1 ? "" : "s"} shown`}
            </p>
          </div>
          {filters.status !== "all" ? (
            <Link
              href={basePath}
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              Clear filter
            </Link>
          ) : null}
        </div>

        {loading ? (
          <BookingListSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Couldn't load bookings"
            message={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : data && data.bookings.length === 0 ? (
          filters.status !== "all" ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title={`No ${BOOKING_STATUS_META[filters.status].label.toLowerCase()} bookings`}
              description={BOOKING_STATUS_META[filters.status].description}
            >
              <Link href={basePath} className={PRIMARY_BUTTON}>
                Show all bookings
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<CalendarCheckIcon className="size-6" />}
              title="No bookings yet"
              description="Find a turf, pick an open slot on a date that suits you and send your first booking request."
            >
              <Link href="/turfs" className={PRIMARY_BUTTON}>
                <SearchIcon className="size-4" />
                Browse turfs
              </Link>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="space-y-4">
              {data.bookings.map((booking) => {
                const detailHref = `${basePath}/${booking.id}`;
                const canCancel = canCancelBooking(booking, todayKey);

                return (
                  <article
                    key={booking.id}
                    className="flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-4 transition hover:border-white/15 sm:p-5 lg:flex-row lg:items-center"
                  >
                    <Link
                      href={detailHref}
                      aria-label={`View booking for ${booking.turf.name}`}
                      className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-navy-800 lg:aspect-[4/3] lg:w-44"
                    >
                      <TurfImage
                        src={booking.turf.images[0]}
                        alt=""
                        className="h-full w-full"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <BookingStatusBadge status={booking.status} size="sm" />
                        <span className="font-mono text-[10px] tracking-[0.12em] text-mist-400">
                          #{booking.id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl leading-none font-bold tracking-wide break-words text-white uppercase">
                        {booking.turf.name}
                      </h3>
                      <dl className="mt-3 grid gap-2 text-sm text-mist-300 sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <dt className="sr-only">Date</dt>
                          <CalendarCheckIcon className="size-4 shrink-0 text-pitch-400" />
                          <dd>
                            {booking.slot
                              ? formatDateKey(booking.slot.date, {
                                  weekday: true,
                                })
                              : "Slot unavailable"}
                          </dd>
                        </div>
                        <div className="flex items-center gap-2">
                          <dt className="sr-only">Time</dt>
                          <ClockIcon className="size-4 shrink-0 text-pitch-400" />
                          <dd>
                            {booking.slot
                              ? formatSlotTime(booking.slot)
                              : "—"}
                          </dd>
                        </div>
                        <div className="flex items-start gap-2 sm:col-span-2">
                          <dt className="sr-only">Location</dt>
                          <MapPinIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                          <dd className="line-clamp-1">
                            {formatAddress(booking.turf.address)}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 flex flex-wrap items-baseline gap-2 text-sm text-mist-300">
                        <span className="font-semibold text-white">
                          {formatPrice(booking.totalAmount)}
                        </span>
                        <span className="text-xs text-mist-400">
                          {BOOKING_STATUS_META[booking.status].description}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
                      {booking.paymentStatus === "paid" ? (
                        <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-4 py-2 font-mono text-[10px] tracking-[0.16em] text-pitch-200 uppercase">
                          <CheckIcon className="size-3.5" />
                          Paid
                        </span>
                      ) : canPayForBooking(booking) ? (
                        <Link
                          href={detailHref}
                          className={`${PRIMARY_BUTTON} px-4 py-2`}
                        >
                          <CreditCardIcon className="size-4" />
                          Pay now
                        </Link>
                      ) : null}
                      <Link
                        href={detailHref}
                        className={`${SECONDARY_BUTTON} px-4 py-2`}
                      >
                        View details
                        <ArrowRightIcon className="size-4" />
                      </Link>
                      {canCancel ? (
                        <button
                          type="button"
                          onClick={() => openCancelDialog(booking)}
                          className={`${DANGER_OUTLINE_BUTTON} px-4 py-2`}
                        >
                          Cancel booking
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-8">
              <Pagination
                pagination={data.pagination}
                makeHref={(page) =>
                  bookingFiltersToHref(basePath, { ...filters, page })
                }
                itemLabel="bookings"
              />
            </div>
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Cancel booking?"
        description={
          cancelTarget ? (
            <>
              Your booking for{" "}
              <strong className="font-semibold text-white">
                {cancelTarget.turf.name}
              </strong>
              {cancelTarget.slot ? (
                <>
                  {" "}
                  on{" "}
                  <strong className="font-semibold text-white">
                    {formatDateKey(cancelTarget.slot.date, { weekday: true })}
                  </strong>{" "}
                  at{" "}
                  <strong className="font-semibold text-white">
                    {formatSlotTime(cancelTarget.slot)}
                  </strong>
                </>
              ) : null}{" "}
              will be cancelled and the slot released for other players. This
              cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Cancel booking"
        busyLabel="Cancelling…"
        cancelLabel="Keep booking"
        busy={cancelling}
        error={cancelError}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={closeCancelDialog}
      />
    </div>
  );
}
