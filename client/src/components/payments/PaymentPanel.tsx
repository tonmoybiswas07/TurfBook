"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { InlineError } from "@/components/bookings/BookingStates";
import { PaymentStatusBadge } from "@/components/payments/PaymentStatusBadge";
import {
  AlertCircleIcon,
  CheckIcon,
  CreditCardIcon,
  LoaderIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  canPayForBooking,
  formatTimestamp,
  type Booking,
} from "@/lib/bookings";
import {
  createCheckoutSession,
  formatAmount,
  getBookingPayment,
  type Payment,
} from "@/lib/payments";
import { isSessionEndingError } from "@/lib/turfs";
import { PRIMARY_BUTTON } from "@/lib/ui";

interface PaymentPanelProps {
  booking: Booking;
  role: UserRole;
}

/**
 * Payment status + "Pay now" for one booking (Stage 5).
 *
 * - players can start a Stripe Checkout session; the browser is redirected
 *   to Stripe and only the webhook marks the booking as paid;
 * - the latest payment attempt is loaded so a pending or failed checkout can
 *   be explained instead of silently retried;
 * - owners and admins only see whether the player has paid.
 */
export function PaymentPanel({ booking, role }: PaymentPanelProps) {
  const { clearSession } = useAuth();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(role === "player");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const isPlayer = role === "player";
  const paid = booking.paymentStatus === "paid";
  const canPay = isPlayer && canPayForBooking(booking);

  useEffect(() => {
    // Only the player (and the API on their behalf) may read this payment.
    if (!isPlayer) return;

    const controller = new AbortController();

    async function loadPayment() {
      setLoading(true);
      try {
        const result = await getBookingPayment(booking.id, controller.signal);
        if (controller.signal.aborted) return;
        setPayment(result);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (isSessionEndingError(caught)) {
          clearSession();
          return;
        }
        // A missing payment simply means nothing was attempted yet.
        setPayment(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadPayment();
    return () => controller.abort();
  }, [booking.id, isPlayer, attempt, clearSession]);

  async function handlePayNow() {
    if (paying) return;
    setPaying(true);
    setPayError(null);

    try {
      const session = await createCheckoutSession(booking.id);
      // Full page change: Stripe owns the next screen, not the app router.
      window.location.assign(session.url);
    } catch (caught) {
      if (caught instanceof ApiError && isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      setPayError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't start the checkout. Please check your connection and try again.",
      );
      setPaying(false);
      // Refresh the attempt: the server may have created the session already.
      setAttempt((value) => value + 1);
    }
  }

  const attemptStatus = payment?.status ?? null;
  const amountLabel = formatAmount(booking.totalAmount, booking.currency);

  if (paid) {
    return (
      <div className="mt-5 space-y-3 rounded-2xl border border-pitch-400/30 bg-pitch-400/10 px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-pitch-200">
            <CheckIcon className="size-4" />
            Payment received
          </span>
          <PaymentStatusBadge status="paid" size="sm" />
        </div>
        <p className="text-sm text-mist-300">
          {amountLabel} confirmed by Stripe
          {payment?.paidAt ? ` on ${formatTimestamp(payment.paidAt)}` : ""}.
        </p>
        {payment?.transactionId ? (
          <p className="font-mono text-[11px] break-all text-mist-400">
            Transaction {payment.transactionId}
          </p>
        ) : null}
      </div>
    );
  }

  if (!isPlayer) {
    return (
      <p className="mt-5 flex items-start gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-mist-300">
        <CreditCardIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
        {booking.status === "pending" || booking.status === "approved"
          ? "The player pays online from their booking page. This booking is still waiting for that payment."
          : "No online payment applies to this booking anymore."}
      </p>
    );
  }

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-mist-300">
          {attemptStatus === "pending"
            ? "Checkout started"
            : attemptStatus === "failed"
              ? "Last attempt not completed"
              : "Not paid yet"}
        </span>
        {loading ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
            <LoaderIcon className="size-3 animate-spin" />
            Checking…
          </span>
        ) : attemptStatus ? (
          <PaymentStatusBadge status={attemptStatus} size="sm" />
        ) : null}
      </div>

      {attemptStatus === "pending" ? (
        <p className="text-xs leading-relaxed text-mist-400">
          A checkout is already open for this booking. Pressing Pay now brings
          you back to the same Stripe page — you will never be charged twice.
        </p>
      ) : null}

      {attemptStatus === "failed" ? (
        <p className="text-xs leading-relaxed text-mist-400">
          Your previous checkout expired without a payment. Start again whenever
          you are ready.
        </p>
      ) : null}

      {canPay ? (
        <button
          type="button"
          onClick={() => void handlePayNow()}
          disabled={paying}
          className={`${PRIMARY_BUTTON} w-full py-3 text-base`}
        >
          {paying ? (
            <>
              <LoaderIcon className="size-4 animate-spin" />
              Opening Stripe…
            </>
          ) : (
            <>
              <CreditCardIcon className="size-4" />
              Pay now · {amountLabel}
            </>
          )}
        </button>
      ) : null}

      {payError ? <InlineError>{payError}</InlineError> : null}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-mist-400">
        <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
        Payments run through Stripe Checkout in test mode. The server confirms
        every payment from Stripe&apos;s own webhook — coming back to this page
        alone never marks a booking as paid.
      </p>
    </div>
  );
}
