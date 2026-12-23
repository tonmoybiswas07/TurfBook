import type { ReactNode } from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  SparkIcon,
  XIcon,
} from "@/components/ui/Icons";

// ---------------------------------------------------------------------------
// Loading skeletons
// ---------------------------------------------------------------------------

/** Pulse cards shown while available slots load on a turf page. */
export function SlotGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-live="polite">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            aria-hidden
            className="h-[92px] animate-pulse rounded-2xl border border-white/[0.08] bg-white/[0.05]"
          />
        ))}
      </div>
      <span className="sr-only">Loading available slots…</span>
    </div>
  );
}

/** Pulse rows shown while a booking list loads. */
export function BookingListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden
          className="flex flex-col gap-5 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-4 sm:p-5 lg:flex-row lg:items-center"
        >
          <div className="aspect-[16/10] w-full shrink-0 animate-pulse rounded-2xl bg-white/[0.06] lg:aspect-[4/3] lg:w-40" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-24 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-7 w-2/3 animate-pulse rounded-lg bg-white/[0.08]" />
            <div className="h-4 w-1/2 animate-pulse rounded-md bg-white/[0.06]" />
            <div className="h-4 w-1/3 animate-pulse rounded-md bg-white/[0.06]" />
          </div>
          <div className="flex gap-2 lg:flex-col">
            <div className="h-10 w-28 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-10 w-28 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading bookings…</span>
    </div>
  );
}

/** Pulse rows shown while the owner/admin slot manager loads. */
export function SlotManagerSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      {[0, 1, 2, 3].map((item) => (
        <div
          key={item}
          aria-hidden
          className="flex flex-col gap-4 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-3">
            <div className="h-5 w-28 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-7 w-56 max-w-full animate-pulse rounded-lg bg-white/[0.08]" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-white/[0.06]" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-9 w-24 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading slots…</span>
    </div>
  );
}

/** Loading placeholder for the booking confirmation and details pages. */
export function BookingDetailsSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div aria-hidden className="space-y-4">
        <div className="h-5 w-40 animate-pulse rounded-md bg-white/[0.06]" />
        <div className="h-7 w-48 animate-pulse rounded-full bg-white/[0.08]" />
        <div className="h-12 w-80 max-w-full animate-pulse rounded-2xl bg-white/[0.08]" />
      </div>
      <div aria-hidden className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="h-80 animate-pulse rounded-3xl border border-white/[0.08] bg-navy-900/60" />
        <div className="h-64 animate-pulse rounded-3xl border border-white/[0.08] bg-navy-900/60" />
      </div>
      <span className="sr-only">Loading booking details…</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inline banner
// ---------------------------------------------------------------------------

type NoticeTone = "success" | "error" | "info";

const NOTICE_STYLES: Record<NoticeTone, string> = {
  success: "border-pitch-400/30 bg-pitch-400/10 text-pitch-100",
  error: "border-red-400/35 bg-red-400/10 text-red-100",
  info: "border-sky-400/30 bg-sky-400/10 text-sky-100",
};

const NOTICE_ICON_STYLES: Record<NoticeTone, string> = {
  success: "bg-pitch-400/20 text-pitch-300",
  error: "bg-red-400/20 text-red-300",
  info: "bg-sky-400/20 text-sky-300",
};

/** Success / error / info message strip with an optional dismiss button. */
export function NoticeBanner({
  tone = "success",
  children,
  onDismiss,
}: {
  tone?: NoticeTone;
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const Icon =
    tone === "success" ? CheckIcon : tone === "error" ? AlertCircleIcon : SparkIcon;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start justify-between gap-4 rounded-2xl border px-4 py-3.5 text-sm ${NOTICE_STYLES[tone]}`}
    >
      <p className="flex items-start gap-2.5">
        <span
          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${NOTICE_ICON_STYLES[tone]}`}
        >
          <Icon className="size-3.5" />
        </span>
        <span className="min-w-0 break-words">{children}</span>
      </p>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="grid size-7 shrink-0 place-items-center rounded-full opacity-80 transition hover:bg-white/10 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
        >
          <XIcon className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

/** Small server-error style alert used inside forms and action panels. */
export function InlineError({
  children,
  id,
}: {
  children: ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200"
    >
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}
