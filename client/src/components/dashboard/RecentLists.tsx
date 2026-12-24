import Link from "next/link";
import { BookingStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { PaymentStatusBadge } from "@/components/payments/PaymentStatusBadge";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { formatDateKey, formatTimestamp } from "@/lib/bookings";
import type { RecentBooking, RecentUser } from "@/lib/dashboard";
import { ROLE_LABELS } from "@/lib/auth";
import { formatAmount, type Payment } from "@/lib/payments";

const ROW_CLASSES =
  "group flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 transition hover:border-white/20 hover:bg-white/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400";

const ID_LABEL = "font-mono text-[10px] tracking-[0.14em] text-mist-400 uppercase";

// ---------------------------------------------------------------------------
// Recent bookings
// ---------------------------------------------------------------------------

interface RecentBookingListProps {
  bookings: RecentBooking[];
  emptyLabel: string;
  /** List page the rows link to, e.g. /dashboard/player/bookings. */
  bookingsHref: string;
  /** Show the player's name (owner and admin lists). */
  showPlayer?: boolean;
}

export function RecentBookingList({
  bookings,
  emptyLabel,
  bookingsHref,
  showPlayer = false,
}: RecentBookingListProps) {
  if (bookings.length === 0) {
    return <p className="text-sm text-mist-400">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3">
      {bookings.map((booking) => {
        const slotLabel = booking.slotDate
          ? `${formatDateKey(booking.slotDate, { weekday: true })} · ${booking.slotStartTime}–${booking.slotEndTime}`
          : "Time to be confirmed";

        return (
          <li key={booking.id}>
            <Link href={`${bookingsHref}/${booking.id}`} className={ROW_CLASSES}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BookingStatusBadge status={booking.status} size="sm" />
                  <span className="truncate text-sm font-medium text-white">
                    {booking.turfName}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-mist-400">
                  {showPlayer && booking.playerName
                    ? `${booking.playerName} · `
                    : ""}
                  {slotLabel}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="font-display text-lg leading-none font-bold text-white">
                  {formatAmount(booking.totalAmount, booking.currency)}
                </p>
                <p className={`mt-1 ${ID_LABEL}`}>
                  #{booking.id.slice(-6).toUpperCase()}
                </p>
              </div>

              <ArrowRightIcon className="size-4 shrink-0 text-mist-400 transition group-hover:text-pitch-300" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Recent users (admin)
// ---------------------------------------------------------------------------

export function RecentUserList({
  users,
  emptyLabel,
}: {
  users: RecentUser[];
  emptyLabel: string;
}) {
  if (users.length === 0) {
    return <p className="text-sm text-mist-400">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3">
      {users.map((user) => (
        <li key={user.id} className={ROW_CLASSES}>
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full border border-pitch-400/30 bg-pitch-400/15 font-display text-sm font-bold text-pitch-300 uppercase"
          >
            {user.name.trim().charAt(0).toUpperCase() || "?"}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-mist-400">{user.email}</p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-mist-200 uppercase">
              {ROLE_LABELS[user.role]}
            </span>
            <span className="font-mono text-[10px] tracking-[0.14em] text-mist-400 uppercase">
              {formatTimestamp(user.createdAt)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Recent payments (admin)
// ---------------------------------------------------------------------------

export function RecentPaymentList({
  payments,
  emptyLabel,
  href = "/dashboard/admin/payments",
}: {
  payments: Payment[];
  emptyLabel: string;
  href?: string;
}) {
  if (payments.length === 0) {
    return <p className="text-sm text-mist-400">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3">
      {payments.map((payment) => (
        <li key={payment.id}>
          <Link href={href} className={ROW_CLASSES}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <PaymentStatusBadge status={payment.status} size="sm" />
                <span className="truncate text-sm font-medium text-white">
                  {payment.booking?.turfName ?? "Turf booking"}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-mist-400">
                {payment.user ? payment.user.name : "Unknown payer"} ·{" "}
                {formatTimestamp(payment.createdAt)}
              </p>
            </div>

            <div className="shrink-0 text-right">
              <p className="font-display text-lg leading-none font-bold text-white">
                {formatAmount(payment.amount, payment.currency)}
              </p>
              <p className={`mt-1 ${ID_LABEL}`}>
                #{payment.id.slice(-6).toUpperCase()}
              </p>
            </div>

            <ArrowRightIcon className="size-4 shrink-0 text-mist-400 transition group-hover:text-pitch-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
