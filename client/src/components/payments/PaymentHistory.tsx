"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { PaymentStatusBadge } from "@/components/payments/PaymentStatusBadge";
import { EmptyState, ErrorState } from "@/components/turfs/TurfStates";
import { Pagination } from "@/components/turfs/Pagination";
import {
  ArrowRightIcon,
  CreditCardIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import { formatDateKey, formatTimestamp } from "@/lib/bookings";
import {
  PAYMENT_STATUSES,
  PAYMENT_STATUS_META,
  formatAmount,
  getAllPayments,
  getMyPayments,
  parsePaymentFilters,
  paymentFiltersToHref,
  type Payment,
  type PaymentListData,
} from "@/lib/payments";
import { isSessionEndingError } from "@/lib/turfs";
import { PRIMARY_BUTTON } from "@/lib/ui";

type HistoryScope = "mine" | "all";

interface PaymentHistoryProps {
  /** "mine" = the player's own records, "all" = every record (admin). */
  scope: HistoryScope;
}

interface LoadState {
  requestKey: string;
  data: PaymentListData | null;
  error: string | null;
}

/**
 * Payment history list (Stage 5): status summary, URL filters, pagination and
 * per-payment details. Wrap in <Suspense> — it reads the URL with
 * useSearchParams.
 */
export function PaymentHistory({ scope }: PaymentHistoryProps) {
  const { clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const basePath =
    scope === "all" ? "/dashboard/admin/payments" : "/dashboard/player/payments";

  const filters = useMemo(
    () => parsePaymentFilters(new URLSearchParams(queryString)),
    [queryString],
  );

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const requestKey = `${scope}:${queryString}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `${scope}:${queryString}#${attempt}`;
    const load = scope === "all" ? getAllPayments : getMyPayments;

    async function loadPayments() {
      try {
        const result = await load(filters, controller.signal);
        if (controller.signal.aborted) return;

        if (
          filters.page > 1 &&
          result.payments.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            paymentFiltersToHref(basePath, {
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
              : "Couldn't load payments. Please check your connection and try again.",
        });
      }
    }

    void loadPayments();
    return () => controller.abort();
  }, [scope, filters, queryString, attempt, basePath, clearSession, router]);

  const summary = data?.summary ?? null;
  const total = data?.pagination.total ?? 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 5 · Payments
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            {scope === "all" ? "All payments" : "Payment history"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            {scope === "all"
              ? "Every Stripe checkout across TurfBook, with the player and booking behind each record."
              : "Every checkout you have started on TurfBook, confirmed by Stripe before it is marked as paid."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href={scope === "all" ? "/dashboard/admin/bookings" : "/dashboard/player/bookings"}
            className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
          >
            {scope === "all" ? "Manage bookings" : "My bookings"}
          </Link>
        </div>
      </header>

      <section aria-label="Payment summary">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                aria-hidden
                className="h-[82px] animate-pulse rounded-2xl border border-white/[0.08] bg-white/[0.05]"
              />
            ))}
            <span className="sr-only">Loading payment summary…</span>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Link
              href={paymentFiltersToHref(basePath, {
                ...filters,
                status: "all",
                page: 1,
              })}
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
                All payments
              </span>
            </Link>
            {PAYMENT_STATUSES.map((status) => {
              const active = filters.status === status;
              return (
                <Link
                  key={status}
                  href={paymentFiltersToHref(basePath, {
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
                      className={`size-1.5 rounded-full ${PAYMENT_STATUS_META[status].dotClassName}`}
                    />
                    <span className="font-display text-3xl leading-none font-bold text-white">
                      {summary[status]}
                    </span>
                  </span>
                  <span className="mt-1.5 block font-mono text-[10px] tracking-[0.16em] text-mist-300 uppercase">
                    {PAYMENT_STATUS_META[status].label}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      <section aria-label="Payment list">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              {filters.status === "all"
                ? "All payments"
                : `${PAYMENT_STATUS_META[filters.status].label} payments`}
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-mist-300"
            >
              {loading
                ? "Loading payments…"
                : error
                  ? "Couldn't load payments."
                  : `${total} payment${total === 1 ? "" : "s"} shown`}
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
            title="Couldn't load payments"
            message={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : data && data.payments.length === 0 ? (
          filters.status !== "all" ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title={`No ${PAYMENT_STATUS_META[filters.status].label.toLowerCase()} payments`}
              description={PAYMENT_STATUS_META[filters.status].description}
            >
              <Link href={basePath} className={PRIMARY_BUTTON}>
                Show all payments
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<CreditCardIcon className="size-6" />}
              title="No payments yet"
              description={
                scope === "all"
                  ? "No player has started a checkout yet. Payments appear here the moment one does."
                  : "When you pay for a booking through Stripe Checkout, the record shows up here with its confirmed status."
              }
            >
              <Link
                href={scope === "all" ? "/dashboard/admin/bookings" : "/turfs"}
                className={PRIMARY_BUTTON}
              >
                {scope === "all" ? "Review bookings" : "Browse turfs"}
              </Link>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="space-y-4">
              {data.payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  scope={scope}
                />
              ))}
            </div>
            <div className="mt-8">
              <Pagination
                pagination={data.pagination}
                makeHref={(page) =>
                  paymentFiltersToHref(basePath, { ...filters, page })
                }
                itemLabel="payments"
              />
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// One payment row
// ---------------------------------------------------------------------------

function PaymentRow({
  payment,
  scope,
}: {
  payment: Payment;
  scope: HistoryScope;
}) {
  const booking = payment.booking;
  const bookingHref =
    scope === "all"
      ? `/dashboard/admin/bookings/${payment.bookingId}`
      : `/dashboard/player/bookings/${payment.bookingId}`;

  const slotLabel =
    booking && booking.slotDate
      ? `${formatDateKey(booking.slotDate, { weekday: true })} · ${booking.slotStartTime}–${booking.slotEndTime}`
      : null;

  return (
    <article className="flex flex-col gap-4 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-4 transition hover:border-white/15 sm:p-5 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PaymentStatusBadge status={payment.status} size="sm" />
          <span className="font-mono text-[10px] tracking-[0.12em] text-mist-400">
            #{payment.id.slice(-6).toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-2xl leading-none font-bold text-white">
            {formatAmount(payment.amount, payment.currency)}
          </span>
          <span className="text-sm font-medium text-mist-200">
            {booking?.turfName ?? "Turf booking"}
          </span>
        </div>

        <dl className="grid gap-x-6 gap-y-1 text-sm text-mist-300 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Booking</dt>
            <dd className="font-mono text-xs text-mist-400">
              {payment.bookingId.slice(-6).toUpperCase()}
            </dd>
            {slotLabel ? <dd>{slotLabel}</dd> : null}
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Created</dt>
            <dd>Started {formatTimestamp(payment.createdAt)}</dd>
          </div>
          {payment.paidAt ? (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Paid</dt>
              <dd className="text-pitch-200">
                Paid {formatTimestamp(payment.paidAt)}
              </dd>
            </div>
          ) : null}
          {payment.transactionId ? (
            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Transaction</dt>
              <dd className="truncate font-mono text-xs text-mist-400">
                {payment.transactionId}
              </dd>
            </div>
          ) : null}
          {scope === "all" && payment.user ? (
            <div className="flex items-center gap-2 sm:col-span-2">
              <dt className="sr-only">Player</dt>
              <dd>
                {payment.user.name}
                <span className="ml-2 text-xs text-mist-400">
                  {payment.user.email}
                </span>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
        <Link
          href={bookingHref}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.98]"
        >
          View booking
          <ArrowRightIcon className="size-4" />
        </Link>
      </div>
    </article>
  );
}
