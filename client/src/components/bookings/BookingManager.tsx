"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  BookingListSkeleton,
  InlineError,
  NoticeBanner,
} from "@/components/bookings/BookingStates";
import { BookingStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { TurfImage } from "@/components/turfs/TurfImage";
import { EmptyState, ErrorState } from "@/components/turfs/TurfStates";
import { Pagination } from "@/components/turfs/Pagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SelectField } from "@/components/ui/Fields";
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  ClockIcon,
  LoaderIcon,
  MailIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_META,
  approveBooking,
  bookingFiltersToHref,
  formatDateKey,
  formatSlotTime,
  getManageableTurfs,
  getManagedBookings,
  parseBookingFilters,
  rejectBooking,
  type Booking,
  type BookingListData,
  type BookingStatus,
} from "@/lib/bookings";
import {
  formatPrice,
  isSessionEndingError,
  type Turf,
} from "@/lib/turfs";
import {
  DANGER_OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/lib/ui";

type ManagerRole = Extract<UserRole, "owner" | "admin">;

interface LoadState {
  requestKey: string;
  data: BookingListData | null;
  error: string | null;
}

interface BookingManagerProps {
  /** Owners review requests for their own turfs; admins see every booking. */
  role: ManagerRole;
}

/**
 * Owner/admin booking requests list: status overview, turf filter, pagination
 * and quick approve/reject actions. Wrap in <Suspense> (useSearchParams).
 */
export function BookingManager({ role }: BookingManagerProps) {
  const { clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const queryKey = `manage-bookings:${role}:${queryString}`;
  const basePath = `/dashboard/${role}/bookings`;
  const isAdmin = role === "admin";

  const filters = useMemo(
    () =>
      parseBookingFilters(new URLSearchParams(queryString), {
        includeTurf: true,
      }),
    [queryString],
  );

  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const [busy, setBusy] = useState<{
    id: string;
    kind: "approve" | "reject";
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requestKey = `${queryKey}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  // Load the turfs this role can filter by (own turfs for owners, all for admins).
  useEffect(() => {
    const controller = new AbortController();

    async function loadTurfs() {
      try {
        const list = await getManageableTurfs(controller.signal);
        if (controller.signal.aborted) return;
        setTurfs(list);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (isSessionEndingError(caught)) clearSession();
      }
    }

    void loadTurfs();
    return () => controller.abort();
  }, [clearSession]);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${queryKey}#${attempt}`;

    async function loadBookings() {
      try {
        const result = await getManagedBookings(filters, controller.signal);
        if (controller.signal.aborted) return;

        if (
          filters.page > 1 &&
          result.bookings.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            bookingFiltersToHref(
              basePath,
              { ...filters, page: result.pagination.totalPages },
              { includeTurf: true },
            ),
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
              : "Couldn't load bookings. Please check your connection and try again.",
        });
      }
    }

    void loadBookings();
    return () => controller.abort();
  }, [filters, queryKey, attempt, basePath, clearSession, router]);

  function pushFilters(next: Partial<typeof filters>) {
    const merged = { ...filters, ...next };
    router.push(
      bookingFiltersToHref(basePath, merged, { includeTurf: true }),
    );
  }

  async function handleApprove(booking: Booking) {
    if (busy) return;
    setBusy({ id: booking.id, kind: "approve" });
    setActionError(null);

    try {
      const next = await approveBooking(booking.id);
      setActionMessage(
        `Booking for ${next.turf.name} approved. ${next.user.name} is confirmed for this slot.`,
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
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't approve this booking. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  function openRejectDialog(booking: Booking) {
    setRejectError(null);
    setActionError(null);
    setRejectTarget(booking);
  }

  function closeRejectDialog() {
    if (rejectBusy) return;
    setRejectTarget(null);
    setRejectError(null);
  }

  async function handleConfirmReject() {
    if (!rejectTarget || rejectBusy) return;
    const target = rejectTarget;

    setRejectBusy(true);
    setRejectError(null);
    setBusy({ id: target.id, kind: "reject" });

    try {
      const next = await rejectBooking(target.id);
      setRejectTarget(null);
      setActionMessage(
        `Booking for ${next.turf.name} rejected. The slot is available for other players.`,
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
      setRejectError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't reject this booking. Please try again.",
      );
    } finally {
      setRejectBusy(false);
      setBusy(null);
    }
  }

  const summary = data?.summary ?? null;
  const total = data?.pagination.total ?? 0;
  const hasFilters = filters.status !== "all" || filters.turfId !== "";
  const selectedTurf = turfs.find((turf) => turf.id === filters.turfId);
  const heading =
    filters.status === "all"
      ? isAdmin
        ? "All requests"
        : "All booking requests"
      : `${BOOKING_STATUS_META[filters.status].label} requests`;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 4 · {isAdmin ? "Admin bookings overview" : "Owner booking requests"}
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            {isAdmin ? "All bookings" : "Booking requests"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            {isAdmin
              ? "Every booking across TurfBook — filter by status or turf, review player requests and keep the booking lifecycle on track."
              : "Review incoming requests for your turfs, approve or reject pending bookings and keep an eye on upcoming games."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            <SearchIcon className="size-4" />
            Browse directory
          </Link>
          <Link href={`/dashboard/${role}/slots`} className={PRIMARY_BUTTON}>
            <CalendarCheckIcon className="size-4" />
            Manage slots
          </Link>
        </div>
      </header>

      {actionMessage ? (
        <NoticeBanner onDismiss={() => setActionMessage(null)}>
          {actionMessage}
        </NoticeBanner>
      ) : null}
      {actionError ? (
        <InlineError>{actionError}</InlineError>
      ) : null}

      <section aria-label="Booking status overview">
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
              href={bookingFiltersToHref(
                basePath,
                { ...filters, status: "all", page: 1 },
                { includeTurf: true },
              )}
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
                  href={bookingFiltersToHref(
                    basePath,
                    { ...filters, status, page: 1 },
                    { includeTurf: true },
                  )}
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

      <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <SelectField
            label="Filter by turf"
            value={filters.turfId}
            onChange={(event) =>
              pushFilters({ turfId: event.target.value, page: 1 })
            }
            hint={
              isAdmin
                ? "Showing every owner's turfs by default."
                : "Only your own turfs are listed."
            }
          >
            <option value="">All turfs</option>
            {filters.turfId && !selectedTurf ? (
              <option value={filters.turfId}>Selected turf</option>
            ) : null}
            {turfs.map((turf) => (
              <option key={turf.id} value={turf.id}>
                {turf.name}
              </option>
            ))}
          </SelectField>

          {hasFilters ? (
            <Link
              href={basePath}
              className={`${SECONDARY_BUTTON} w-full sm:w-auto`}
            >
              Clear filters
            </Link>
          ) : null}
        </div>
      </section>

      <section aria-label="Booking requests">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              {heading}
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
                  : `${total} booking${total === 1 ? "" : "s"}${filters.turfId ? ` · ${selectedTurf?.name ?? "selected turf"}` : ""}`}
            </p>
          </div>
          {filters.status !== "all" ? (
            <p className="text-xs text-mist-400">
              {BOOKING_STATUS_META[filters.status].description}
            </p>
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
          hasFilters ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title="No matching bookings"
              description="No booking requests match these filters. Clear them to see every request across your turfs."
            >
              <Link href={basePath} className={PRIMARY_BUTTON}>
                Clear filters
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<CalendarCheckIcon className="size-6" />}
              title={isAdmin ? "No bookings yet" : "No booking requests yet"}
              description={
                isAdmin
                  ? "No player has booked a slot yet. As soon as a booking is made it will appear here."
                  : "When players book your slots, their requests will appear here so you can approve or reject them. Make sure your turfs have open slots listed."
              }
            >
              <Link href={`/dashboard/${role}/slots`} className={PRIMARY_BUTTON}>
                <CalendarCheckIcon className="size-4" />
                Manage slots
              </Link>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="space-y-4">
              {data.bookings.map((booking) => {
                const detailHref = `${basePath}/${booking.id}`;
                const isPending = booking.status === "pending";
                const isApproving =
                  busy?.id === booking.id && busy.kind === "approve";
                const isRejecting =
                  (busy?.id === booking.id && busy.kind === "reject") ||
                  (rejectTarget?.id === booking.id && rejectBusy);

                return (
                  <article
                    key={booking.id}
                    className="flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-4 transition hover:border-white/15 sm:p-5 lg:flex-row lg:items-center"
                  >
                    <Link
                      href={detailHref}
                      aria-label={`View booking for ${booking.turf.name}`}
                      className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl bg-navy-800 lg:aspect-[4/3] lg:w-40"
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
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-mist-300">
                        <span className="inline-flex items-center gap-1.5">
                          <UsersIcon className="size-3.5 shrink-0 text-pitch-400" />
                          {booking.user.name}
                        </span>
                        {booking.user.email ? (
                          <span className="inline-flex items-center gap-1.5 break-all">
                            <MailIcon className="size-3.5 shrink-0 text-pitch-400" />
                            {booking.user.email}
                          </span>
                        ) : null}
                      </div>
                      <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mist-300">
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
                            {booking.slot ? formatSlotTime(booking.slot) : "—"}
                          </dd>
                        </div>
                        <div className="flex items-center gap-2">
                          <dt className="sr-only">Amount</dt>
                          <dd className="font-semibold text-white">
                            {formatPrice(booking.totalAmount)}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-2.5 text-xs leading-relaxed text-mist-400">
                        {isPending
                          ? `${booking.user.name} is waiting for your decision.`
                          : BOOKING_STATUS_META[booking.status].description}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
                      {isPending ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleApprove(booking)}
                            disabled={busy !== null}
                            className={`${PRIMARY_BUTTON} px-4 py-2`}
                          >
                            {isApproving ? (
                              <>
                                <LoaderIcon className="size-4 animate-spin" />
                                Approving…
                              </>
                            ) : (
                              "Approve"
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectDialog(booking)}
                            disabled={busy !== null}
                            className={`${DANGER_OUTLINE_BUTTON} px-4 py-2`}
                          >
                            {isRejecting ? "Rejecting…" : "Reject"}
                          </button>
                        </>
                      ) : null}
                      <Link
                        href={detailHref}
                        className={`${SECONDARY_BUTTON} px-4 py-2`}
                      >
                        View details
                        <ArrowRightIcon className="size-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-8">
              <Pagination
                pagination={data.pagination}
                makeHref={(page) =>
                  bookingFiltersToHref(
                    basePath,
                    { ...filters, page },
                    { includeTurf: true },
                  )
                }
                itemLabel="bookings"
              />
            </div>
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={rejectTarget !== null}
        title="Reject booking?"
        description={
          rejectTarget ? (
            <>
              <strong className="font-semibold text-white">
                {rejectTarget.user.name}
              </strong>
              &apos;s request for {rejectTarget.turf.name}
              {rejectTarget.slot ? (
                <>
                  {" "}
                  on{" "}
                  <strong className="font-semibold text-white">
                    {formatDateKey(rejectTarget.slot.date, { weekday: true })}
                  </strong>{" "}
                  at{" "}
                  <strong className="font-semibold text-white">
                    {formatSlotTime(rejectTarget.slot)}
                  </strong>
                </>
              ) : null}{" "}
              will be rejected and the slot released for other players. This
              cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Reject booking"
        busyLabel="Rejecting…"
        cancelLabel="Keep request"
        busy={rejectBusy}
        error={rejectError}
        onConfirm={() => void handleConfirmReject()}
        onCancel={closeRejectDialog}
      />
    </div>
  );
}
