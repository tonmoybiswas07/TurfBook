"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { PaymentStatusBadge } from "@/components/payments/PaymentStatusBadge";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  CreditCardIcon,
  LoaderIcon,
} from "@/components/ui/Icons";
import { PageLoader } from "@/components/ui/PageLoader";
import { ApiError } from "@/lib/api";
import { formatTimestamp } from "@/lib/bookings";
import {
  formatAmount,
  getPayment,
  isValidPaymentId,
  type Payment,
} from "@/lib/payments";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

interface PaymentResultProps {
  /** "success" = Stripe returned after checkout, "cancelled" = back button. */
  variant: "success" | "cancelled";
}

type ResultState =
  | { kind: "loading" }
  | { kind: "payment"; payment: Payment }
  | { kind: "unavailable"; message: string };

/**
 * Landing page after Stripe Checkout redirects back to TurfBook.
 *
 * The query string is only a hint: the page re-reads the payment from the API
 * and never treats the redirect itself as proof of payment (that stays the
 * webhook's job on the server).
 */
export function PaymentResult({ variant }: PaymentResultProps) {
  const searchParams = useSearchParams();
  const { status } = useAuth();

  const paymentId = searchParams.get("paymentId");
  const bookingId = searchParams.get("bookingId");
  const hasValidPaymentId = isValidPaymentId(paymentId);

  const [state, setState] = useState<ResultState>(
    variant === "success" ? { kind: "loading" } : { kind: "unavailable", message: "" },
  );

  // Only the fetch lives in the effect; the "bad link" / "signed out" cases
  // below are derived from the URL and session while rendering.
  useEffect(() => {
    if (variant !== "success") return;
    if (status !== "authenticated" || !isValidPaymentId(paymentId)) return;

    const controller = new AbortController();
    const targetId = paymentId;

    async function loadPayment() {
      try {
        const payment = await getPayment(targetId, controller.signal);
        if (controller.signal.aborted) return;
        setState({ kind: "payment", payment });
      } catch (caught) {
        if (controller.signal.aborted) return;
        setState({
          kind: "unavailable",
          message:
            caught instanceof ApiError && caught.status === 404
              ? "We couldn't find that payment. Open your payment history to check its status."
              : "We couldn't load this payment right now. Open your payment history in a moment to confirm it.",
        });
      }
    }

    void loadPayment();
    return () => controller.abort();
  }, [variant, status, paymentId]);

  if (variant === "cancelled") {
    const hasBooking = isValidBookingReference(bookingId);
    return (
      <ResultCard
        tone="neutral"
        icon={<AlertCircleIcon className="size-7" />}
        eyebrow="Checkout cancelled"
        title="No payment was made"
        description="You left Stripe before confirming, so nothing was charged. Your booking is still waiting for its payment and you can try again whenever you like."
        actions={
          <>
            {hasBooking ? (
              <Link
                href={`/dashboard/player/bookings/${bookingId}`}
                className={PRIMARY_BUTTON}
              >
                Back to booking
                <ArrowRightIcon className="size-4" />
              </Link>
            ) : null}
            <Link href="/dashboard/player/payments" className={SECONDARY_BUTTON}>
              Payment history
            </Link>
            <Link href="/turfs" className={SECONDARY_BUTTON}>
              Browse turfs
            </Link>
          </>
        }
      />
    );
  }

  if (status === "loading") {
    return <PageLoader fullScreen label="Confirming your payment…" />;
  }

  if (!hasValidPaymentId) {
    return (
      <ResultCard
        tone="neutral"
        icon={<AlertCircleIcon className="size-7" />}
        eyebrow="Payment link"
        title="This link isn't valid"
        description="This payment link is not valid. Open your payment history to check the status of your payment."
        actions={
          <>
            <Link href="/dashboard/player/payments" className={PRIMARY_BUTTON}>
              Payment history
              <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/turfs" className={SECONDARY_BUTTON}>
              Browse turfs
            </Link>
          </>
        }
      />
    );
  }

  if (status === "unauthenticated") {
    return (
      <ResultCard
        tone="neutral"
        icon={<CreditCardIcon className="size-7" />}
        eyebrow="Sign in required"
        title="See your receipt"
        description="Sign in to view the receipt for this payment. Nothing was charged twice — Stripe only records a payment once."
        actions={
          <>
            <Link href="/login" className={PRIMARY_BUTTON}>
              Sign in
              <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/turfs" className={SECONDARY_BUTTON}>
              Browse turfs
            </Link>
          </>
        }
      />
    );
  }

  if (state.kind === "loading") {
    return <PageLoader fullScreen label="Confirming your payment…" />;
  }

  if (state.kind === "payment") {
    const { payment } = state;

    if (payment.status === "paid") {
      return (
        <ResultCard
          tone="success"
          icon={<CheckIcon className="size-7" />}
          eyebrow="Payment confirmed"
          title="You're all set"
          description={`We received ${formatAmount(payment.amount, payment.currency)}${
            payment.paidAt ? ` on ${formatTimestamp(payment.paidAt)}` : ""
          }. Your booking is paid — show the reference at the venue.`}
          details={
            <dl className="space-y-2 text-left text-sm">
              <ResultDetail label="Amount">
                {formatAmount(payment.amount, payment.currency)}
              </ResultDetail>
              <ResultDetail label="Status">
                <PaymentStatusBadge status={payment.status} size="sm" />
              </ResultDetail>
              {payment.transactionId ? (
                <ResultDetail label="Transaction">
                  <span className="font-mono break-all">
                    {payment.transactionId}
                  </span>
                </ResultDetail>
              ) : null}
              <ResultDetail label="Booking">
                <span className="font-mono">
                  #{payment.bookingId.slice(-6).toUpperCase()}
                </span>
              </ResultDetail>
            </dl>
          }
          actions={
            <>
              <Link
                href={`/dashboard/player/bookings/${payment.bookingId}`}
                className={PRIMARY_BUTTON}
              >
                View booking
                <ArrowRightIcon className="size-4" />
              </Link>
              <Link href="/dashboard/player/payments" className={SECONDARY_BUTTON}>
                Payment history
              </Link>
            </>
          }
        />
      );
    }

    if (payment.status === "pending") {
      return (
        <ResultCard
          tone="info"
          icon={<LoaderIcon className="size-7 animate-spin" />}
          eyebrow="Payment processing"
          title="Confirming with Stripe"
          description="Stripe is finishing the payment. This page updates as soon as our server records it — you can also check your payment history."
          actions={
            <>
              <Link
                href={`/dashboard/player/bookings/${payment.bookingId}`}
                className={PRIMARY_BUTTON}
              >
                View booking
                <ArrowRightIcon className="size-4" />
              </Link>
              <Link href="/dashboard/player/payments" className={SECONDARY_BUTTON}>
                Payment history
              </Link>
            </>
          }
        />
      );
    }

    return (
      <ResultCard
        tone="error"
        icon={<AlertCircleIcon className="size-7" />}
        eyebrow={`Payment ${payment.status}`}
        title="This payment didn't go through"
        description="Stripe did not confirm this checkout, so nothing was charged. Open the booking and start the checkout again when you are ready."
        actions={
          <>
            <Link
              href={`/dashboard/player/bookings/${payment.bookingId}`}
              className={PRIMARY_BUTTON}
            >
              Back to booking
              <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/dashboard/player/payments" className={SECONDARY_BUTTON}>
              Payment history
            </Link>
          </>
        }
      />
    );
  }

  const unavailableMessage =
    state.kind === "unavailable"
      ? state.message
      : "We're confirming your payment with Stripe right now.";

  return (
    <ResultCard
      tone="success"
      icon={<CheckIcon className="size-7" />}
      eyebrow="Checkout complete"
      title="Thanks — we're confirming your payment"
      description={`${unavailableMessage} Payments are only marked as paid after Stripe confirms them to our server.`}
      actions={
        <>
          <Link href="/dashboard/player/payments" className={PRIMARY_BUTTON}>
            Payment history
            <ArrowRightIcon className="size-4" />
          </Link>
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            Browse turfs
          </Link>
        </>
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Presentational helpers
// ---------------------------------------------------------------------------

function isValidBookingReference(value: string | null): boolean {
  return typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);
}

const TONE_STYLES = {
  success: "border-pitch-400/30 bg-pitch-400/[0.07]",
  info: "border-sky-400/30 bg-sky-400/[0.07]",
  error: "border-red-400/30 bg-red-400/[0.07]",
  neutral: "border-white/[0.1] bg-navy-900/70",
} as const;

const TONE_ICON_STYLES = {
  success: "bg-pitch-400/15 text-pitch-300",
  info: "bg-sky-400/15 text-sky-300",
  error: "bg-red-400/15 text-red-300",
  neutral: "bg-white/[0.06] text-mist-200",
} as const;

function ResultCard({
  tone,
  icon,
  eyebrow,
  title,
  description,
  details,
  actions,
}: {
  tone: keyof typeof TONE_STYLES;
  icon: ReactNode;
  eyebrow: string;
  title: string;
  description: string;
  details?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-16 sm:px-8">
      <div
        className={`w-full max-w-xl rounded-3xl border p-7 text-center sm:p-9 ${TONE_STYLES[tone]}`}
      >
        <span
          className={`mx-auto grid size-16 place-items-center rounded-full ${TONE_ICON_STYLES[tone]}`}
        >
          {icon}
        </span>
        <p className="mt-5 font-mono text-[10px] tracking-[0.22em] text-mist-400 uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-3 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-mist-300 sm:text-base">
          {description}
        </p>

        {details ? <div className="mt-6">{details}</div> : null}

        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {actions}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-mist-400">
          <CreditCardIcon className="size-4" />
          Payments are verified by Stripe on the server — never by this page.
        </p>
      </div>
    </div>
  );
}

function ResultDetail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
      <dt className="text-xs text-mist-400">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-white">
        {children}
      </dd>
    </div>
  );
}
