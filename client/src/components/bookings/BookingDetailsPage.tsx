"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  BookingDetailsSkeleton,
  InlineError,
  NoticeBanner,
} from "@/components/bookings/BookingStates";
import {
  BookingStatusBadge,
  SlotStatusBadge,
} from "@/components/bookings/BookingStatusBadge";
import { TurfImage } from "@/components/turfs/TurfImage";
import { ErrorState } from "@/components/turfs/TurfStates";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  ClockIcon,
  LoaderIcon,
  MapPinIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  BOOKING_STATUS_META,
  approveBooking,
  canCancelBooking,
  cancelBooking,
  completeBooking,
  formatBookingDateTime,
  formatDateKey,
  formatSlotDuration,
  formatSlotTime,
  formatTimestamp,
  getManagedBooking,
  getMyBooking,
  isValidBookingId,
  rejectBooking,
  todayDateKey,
  type Booking,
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

type DetailsRole = UserRole;
type LoadErrorKind = "forbidden" | "notfound" | "other";

interface LoadError {
  kind: LoadErrorKind;
  message: string;
}

interface LoadState {
  requestKey: string;
  booking: Booking | null;
  error: LoadError | null;
}

interface DialogAction {
  kind: "cancel" | "reject";
  bookingId: string;
}

interface BookingDetailsPageProps {
  role: DetailsRole;
  bookingId: string;
  /** Optional ?notice=created from the confirmation redirect. */
  notice?: string;
}

/** Shared booking details page for players, turf owners and admins. */
export function BookingDetailsPage({
  role,
  bookingId,
  notice,
}: BookingDetailsPageProps) {
  const { clearSession } = useAuth();
  const validId = isValidBookingId(bookingId);
  const basePath = `/dashboard/${role}/bookings`;

  const [todayKey] = useState(() => todayDateKey());
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    booking: null,
    error: null,
  });
  const [updated, setUpdated] = useState<{
    bookingId: string;
    booking: Booking;
  } | null>(null);

  const [busyAction, setBusyAction] = useState<"approve" | "complete" | null>(
    null,
  );
  const [dialogAction, setDialogAction] = useState<DialogAction | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    bookingId: string;
    text: string;
  } | null>(null);
  const [actionError, setActionError] = useState<{
    bookingId: string;
    text: string;
  } | null>(null);
  const [dismissedNotice, setDismissedNotice] = useState<string | null>(null);

  const requestKey = `${role}:${bookingId}#${attempt}`;
  const loading = validId && state.requestKey !== requestKey;
  const error = validId && !loading ? state.error : null;
  const loadedBooking =
    updated?.bookingId === bookingId ? updated.booking : state.booking;
  const booking = loading ? null : loadedBooking;

  useEffect(() => {
    if (!validId) return;

    const controller = new AbortController();
    const key = `${role}:${bookingId}#${attempt}`;
    const load = role === "player" ? getMyBooking : getManagedBooking;

    async function loadBooking() {
      try {
        const result = await load(bookingId, controller.signal);
        if (controller.signal.aborted) return;
        setState({ requestKey: key, booking: result, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (isSessionEndingError(caught)) {
          clearSession();
          return;
        }

        if (caught instanceof ApiError && caught.status === 403) {
          setState({
            requestKey: key,
            booking: null,
            error: {
              kind: "forbidden",
              message:
                caught.message || "You don't have permission to view this booking.",
            },
          });
          return;
        }

        if (caught instanceof ApiError && caught.status === 404) {
          setState({
            requestKey: key,
            booking: null,
            error: {
              kind: "notfound",
              message: caught.message || "Booking not found.",
            },
          });
          return;
        }

        setState({
          requestKey: key,
          booking: null,
          error: {
            kind: "other",
            message:
              caught instanceof ApiError
                ? caught.message
                : "Couldn't load this booking. Please check your connection and try again.",
          },
        });
      }
    }

    void loadBooking();
    return () => controller.abort();
  }, [role, bookingId, validId, attempt, clearSession]);

  function applyUpdated(next: Booking, message: string) {
    setUpdated({ bookingId: next.id, booking: next });
    setActionError(null);
    setActionMessage({ bookingId: next.id, text: message });
  }

  async function runDirectAction(kind: "approve" | "complete") {
    if (!booking || busyAction) return;
    const targetId = booking.id;
    const action = kind === "approve" ? approveBooking : completeBooking;

    setBusyAction(kind);
    setActionError(null);

    try {
      const next = await action(targetId);
      applyUpdated(
        next,
        kind === "approve"
          ? "Booking approved. The player is confirmed for this slot."
          : "Booking marked as completed. Nice game!",
      );
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      setActionMessage(null);
      setActionError({
        bookingId: targetId,
        text:
          caught instanceof ApiError
            ? caught.message
            : "Couldn't update this booking. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  function openDialog(kind: "cancel" | "reject") {
    if (!booking) return;
    setDialogError(null);
    setDialogAction({ kind, bookingId: booking.id });
  }

  function closeDialog() {
    if (dialogBusy) return;
    setDialogAction(null);
    setDialogError(null);
  }

  async function handleDialogConfirm() {
    if (!dialogAction || dialogBusy) return;
    const { kind, bookingId: id } = dialogAction;

    setDialogBusy(true);
    setDialogError(null);

    try {
      const next =
        kind === "cancel" ? await cancelBooking(id) : await rejectBooking(id);
      setDialogAction(null);
      applyUpdated(
        next,
        kind === "cancel"
          ? "Booking cancelled. The slot has been released for other players."
          : "Booking rejected. The slot has been released for other players.",
      );
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      setDialogError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't update this booking. Please try again.",
      );
    } finally {
      setDialogBusy(false);
    }
  }

  if (!validId) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <ErrorState
          title="Booking not found"
          message="This booking reference is not valid. Open it again from your bookings list."
        >
          <Link href={basePath} className={PRIMARY_BUTTON}>
            <ArrowLeftIcon className="size-4" />
            Back to bookings
          </Link>
        </ErrorState>
      </div>
    );
  }

  if (loading) {
    return <BookingDetailsSkeleton />;
  }

  if (error || !booking) {
    const title =
      error?.kind === "forbidden"
        ? "You can't view this booking"
        : error?.kind === "notfound"
          ? "Booking not found"
          : "Couldn't load this booking";

    return (
      <div className="mx-auto w-full max-w-2xl">
        <ErrorState
          title={title}
          message={error?.message ?? "Please try again."}
          onRetry={
            !error || error.kind === "other"
              ? () => setAttempt((value) => value + 1)
              : undefined
          }
        >
          <Link href={basePath} className={SECONDARY_BUTTON}>
            <ArrowLeftIcon className="size-4" />
            Back to bookings
          </Link>
        </ErrorState>
      </div>
    );
  }

  const meta = BOOKING_STATUS_META[booking.status];
  const slot = booking.slot;
  const message =
    actionMessage?.bookingId === booking.id ? actionMessage.text : null;
  const errorText =
    actionError?.bookingId === booking.id ? actionError.text : null;

  const createdNotice =
    notice === "created" && dismissedNotice !== "created"
      ? "Booking request sent! The turf owner will review it soon. You can track the status on this page."
      : null;

  const canCancel = canCancelBooking(booking, todayKey);
  const canManage = role === "owner" || role === "admin";
  const canComplete = canManage && booking.status === "approved";
  const canApprove = canManage && booking.status === "pending";
  const canReject = canManage && booking.status === "pending";
  const canPlayerCancel = role === "player" && canCancel;
  const canAdminCancel = role === "admin" && canCancel;
  const cancelClosed =
    role === "player" &&
    (booking.status === "pending" || booking.status === "approved") &&
    !canCancel;

  const dialogTarget = dialogAction?.bookingId === booking.id ? dialogAction : null;

  return (
    <div className="space-y-7">
      <div>
        <Link
          href={basePath}
          className="inline-flex items-center gap-2 rounded-full py-1 text-sm font-medium text-mist-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
        >
          <ArrowLeftIcon className="size-4" />
          {role === "player"
            ? "Back to my bookings"
            : role === "owner"
              ? "Back to booking requests"
              : "Back to all bookings"}
        </Link>
      </div>

      <header>
        <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
          <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
          Stage 4 · Booking reference
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            Booking #{booking.id.slice(-6).toUpperCase()}
          </h1>
          <BookingStatusBadge status={booking.status} />
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
          {meta.description}
        </p>
      </header>

      {createdNotice ? (
        <NoticeBanner onDismiss={() => setDismissedNotice("created")}>
          {createdNotice}
        </NoticeBanner>
      ) : null}
      {message ? (
        <NoticeBanner onDismiss={() => setActionMessage(null)}>
          {message}
        </NoticeBanner>
      ) : null}
      {errorText ? <InlineError>{errorText}</InlineError> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-8">
        <div className="min-w-0 space-y-6">
          <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/60">
            <div className="relative aspect-[16/7] w-full bg-navy-800">
              <TurfImage
                src={booking.turf.images[0]}
                alt={`${booking.turf.name} photo`}
                className="h-full w-full"
              />
            </div>
            <div className="p-5 sm:p-7">
              <h2 className="font-display text-3xl leading-none font-bold tracking-wide break-words text-white uppercase">
                {booking.turf.name}
              </h2>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-mist-300">
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                {formatAddress(booking.turf.address)}
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm text-mist-400">
                <UsersIcon className="size-4 shrink-0 text-pitch-400" />
                Managed by{" "}
                <span className="font-medium text-mist-200">
                  {booking.turf.owner.name}
                </span>
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
                Slot
              </h2>
              {slot ? <SlotStatusBadge status={slot.status} /> : null}
            </div>
            {slot ? (
              <>
                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                    <CalendarCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                    <div>
                      <dt className="text-xs text-mist-400">Date</dt>
                      <dd className="mt-0.5 font-medium text-white">
                        {formatDateKey(slot.date, { weekday: true })}
                      </dd>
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
                <p className="mt-4 text-sm text-mist-300">
                  {formatBookingDateTime(booking)}
                </p>
              </>
            ) : (
              <p className="mt-4 text-sm text-mist-300">
                The slot linked to this booking is no longer available to load.
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-7">
            <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
              Booking information
            </h2>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <dt className="text-xs text-mist-400">Player</dt>
                <dd className="mt-1 font-medium break-words text-white">
                  {booking.user.name}
                </dd>
                {booking.user.email ? (
                  <dd className="mt-0.5 text-xs break-words text-mist-300">
                    {booking.user.email}
                  </dd>
                ) : null}
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <dt className="text-xs text-mist-400">Booking reference</dt>
                <dd className="mt-1 font-mono text-xs break-all text-white">
                  {booking.id}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <dt className="text-xs text-mist-400">Requested on</dt>
                <dd className="mt-1 font-medium text-white">
                  {formatTimestamp(booking.createdAt)}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5">
                <dt className="text-xs text-mist-400">Last updated</dt>
                <dd className="mt-1 font-medium text-white">
                  {formatTimestamp(booking.updatedAt)}
                </dd>
              </div>
              {booking.cancelledAt ? (
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5 sm:col-span-2">
                  <dt className="text-xs text-mist-400">Cancelled on</dt>
                  <dd className="mt-1 font-medium text-white">
                    {formatTimestamp(booking.cancelledAt)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-3xl border border-pitch-400/25 bg-navy-900/80 p-6 sm:p-7">
            <p className="font-mono text-[10px] tracking-[0.22em] text-pitch-300 uppercase">
              Payment summary
            </p>
            <div className="mt-4 flex items-baseline justify-between gap-4">
              <span className="text-sm text-mist-300">Total amount</span>
              <span className="font-display text-4xl leading-none font-bold text-white">
                {formatPrice(booking.totalAmount)}
              </span>
            </div>
            <p className="mt-2 text-right text-xs text-mist-400">
              Currency {booking.currency}
            </p>

            <p className="mt-5 flex items-start gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-mist-300">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
              {booking.status === "pending"
                ? "The slot is held for you while the turf owner reviews this request. No payment is collected online."
                : booking.status === "approved"
                  ? "Your slot is confirmed. Pay the turf directly at the venue — no online payment is collected here."
                  : booking.status === "completed"
                    ? "This game has been marked as completed. No online payment was collected on TurfBook."
                    : "No payment is collected online on TurfBook in this stage."}
            </p>

            {canApprove || canReject || canComplete || canPlayerCancel || canAdminCancel ? (
              <div className="mt-6 space-y-3">
                {canApprove ? (
                  <button
                    type="button"
                    onClick={() => void runDirectAction("approve")}
                    disabled={busyAction !== null}
                    className={`${PRIMARY_BUTTON} w-full py-3 text-base`}
                  >
                    {busyAction === "approve" ? (
                      <>
                        <LoaderIcon className="size-4 animate-spin" />
                        Approving…
                      </>
                    ) : (
                      "Approve booking"
                    )}
                  </button>
                ) : null}
                {canComplete ? (
                  <button
                    type="button"
                    onClick={() => void runDirectAction("complete")}
                    disabled={busyAction !== null}
                    className={`${PRIMARY_BUTTON} w-full py-3 text-base`}
                  >
                    {busyAction === "complete" ? (
                      <>
                        <LoaderIcon className="size-4 animate-spin" />
                        Marking completed…
                      </>
                    ) : (
                      "Mark as completed"
                    )}
                  </button>
                ) : null}
                {canReject ? (
                  <button
                    type="button"
                    onClick={() => openDialog("reject")}
                    disabled={busyAction !== null}
                    className={`${DANGER_OUTLINE_BUTTON} w-full py-3 text-base`}
                  >
                    Reject booking
                  </button>
                ) : null}
                {canPlayerCancel || canAdminCancel ? (
                  <button
                    type="button"
                    onClick={() => openDialog("cancel")}
                    disabled={busyAction !== null}
                    className={`${DANGER_OUTLINE_BUTTON} w-full py-3 text-base`}
                  >
                    Cancel booking
                  </button>
                ) : null}
              </div>
            ) : null}

            {cancelClosed ? (
              <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-mist-300">
                This booking is on a past date and can no longer be cancelled.
                Please contact {booking.turf.owner.name} if you need help.
              </p>
            ) : null}

            {role === "admin" && booking.status === "approved" ? (
              <p className="mt-4 text-xs leading-relaxed text-mist-400">
                Admins can cancel an approved booking before its slot day, or
                mark it as completed once the game has been played.
              </p>
            ) : null}

            {role === "owner" && booking.status === "approved" ? (
              <p className="mt-4 text-xs leading-relaxed text-mist-400">
                Mark the booking as completed after the game has been played.
                Only players or admins can cancel a booking.
              </p>
            ) : null}

            <Link
              href={basePath}
              className={`${SECONDARY_BUTTON} mt-4 w-full`}
            >
              <ArrowLeftIcon className="size-4" />
              Back to bookings
            </Link>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={dialogTarget !== null}
        title={dialogTarget?.kind === "reject" ? "Reject booking?" : "Cancel booking?"}
        description={
          dialogTarget?.kind === "reject" ? (
            <>
              <strong className="font-semibold text-white">
                {booking.user.name}
              </strong>
              &apos;s request for {booking.turf.name}
              {slot ? (
                <>
                  {" "}
                  on{" "}
                  <strong className="font-semibold text-white">
                    {formatDateKey(slot.date, { weekday: true })}
                  </strong>{" "}
                  at{" "}
                  <strong className="font-semibold text-white">
                    {formatSlotTime(slot)}
                  </strong>
                </>
              ) : null}{" "}
              will be rejected and the slot released for other players. This
              cannot be undone.
            </>
          ) : (
            <>
              This booking for{" "}
              <strong className="font-semibold text-white">
                {booking.turf.name}
              </strong>
              {slot ? (
                <>
                  {" "}
                  on{" "}
                  <strong className="font-semibold text-white">
                    {formatDateKey(slot.date, { weekday: true })}
                  </strong>{" "}
                  at{" "}
                  <strong className="font-semibold text-white">
                    {formatSlotTime(slot)}
                  </strong>
                </>
              ) : null}{" "}
              will be cancelled and the slot released for other players. This
              cannot be undone.
            </>
          )
        }
        confirmLabel={
          dialogTarget?.kind === "reject" ? "Reject booking" : "Cancel booking"
        }
        busyLabel={
          dialogTarget?.kind === "reject" ? "Rejecting…" : "Cancelling…"
        }
        cancelLabel={dialogTarget?.kind === "reject" ? "Keep request" : "Keep booking"}
        busy={dialogBusy}
        error={dialogError}
        onConfirm={() => void handleDialogConfirm()}
        onCancel={closeDialog}
      />
    </div>
  );
}
