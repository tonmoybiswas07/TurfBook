import type { ReactNode } from "react";
import { AlertCircleIcon, RefreshIcon } from "@/components/ui/Icons";
import { PRIMARY_BUTTON } from "@/lib/ui";

// ---------------------------------------------------------------------------
// Loading skeletons
// ---------------------------------------------------------------------------

export function TurfCardSkeleton() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/60"
    >
      <div className="aspect-[16/10] animate-pulse bg-white/[0.06]" />
      <div className="space-y-3 p-5 sm:p-6">
        <div className="flex gap-2">
          <div className="h-5 w-16 animate-pulse rounded-full bg-white/[0.08]" />
          <div className="h-5 w-14 animate-pulse rounded-full bg-white/[0.08]" />
        </div>
        <div className="h-7 w-3/4 animate-pulse rounded-lg bg-white/[0.08]" />
        <div className="h-4 w-full animate-pulse rounded-md bg-white/[0.06]" />
        <div className="h-4 w-2/3 animate-pulse rounded-md bg-white/[0.06]" />
        <div className="flex justify-between gap-3 pt-4">
          <div className="h-4 w-32 animate-pulse rounded-md bg-white/[0.06]" />
          <div className="h-4 w-12 animate-pulse rounded-md bg-white/[0.06]" />
        </div>
      </div>
    </div>
  );
}

export function TurfGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-live="polite">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <TurfCardSkeleton key={index} />
        ))}
      </div>
      <span className="sr-only">Loading turfs…</span>
    </div>
  );
}

export function TurfRowSkeleton({ count = 3 }: { count?: number }) {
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
            <div className="h-7 w-2/3 animate-pulse rounded-lg bg-white/[0.08]" />
            <div className="h-4 w-1/2 animate-pulse rounded-md bg-white/[0.06]" />
            <div className="h-4 w-1/3 animate-pulse rounded-md bg-white/[0.06]" />
          </div>
          <div className="flex gap-2 lg:flex-col">
            <div className="h-9 w-20 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-9 w-20 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading turfs…</span>
    </div>
  );
}

function FilterBlockSkeleton() {
  return (
    <div
      aria-hidden
      className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-6"
    >
      <div className="h-4 w-36 animate-pulse rounded-md bg-white/[0.08]" />
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] md:col-span-2 xl:col-span-4" />
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] xl:col-span-3" />
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] xl:col-span-2" />
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] xl:col-span-3" />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-12">
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] lg:col-span-3 xl:col-span-2" />
        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] lg:col-span-3 xl:col-span-2" />
        <div className="h-12 animate-pulse rounded-full bg-white/[0.06] lg:col-span-6 lg:col-start-7 xl:col-span-8" />
      </div>
    </div>
  );
}

/** Static fallback shown while the public listing's URL state resolves. */
export function TurfBrowseSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex-1">
      <section className="border-b border-white/[0.06]">
        <div className="mx-auto w-full max-w-7xl px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12 lg:px-10">
          <div aria-hidden className="h-7 w-36 animate-pulse rounded-full bg-white/[0.08]" />
          <div aria-hidden className="mt-5 h-12 w-full max-w-xl animate-pulse rounded-2xl bg-white/[0.08]" />
          <div aria-hidden className="mt-4 h-5 w-full max-w-2xl animate-pulse rounded-md bg-white/[0.06]" />
        </div>
      </section>
      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        <FilterBlockSkeleton />
        <div className="mt-8">
          <TurfGridSkeleton count={6} />
        </div>
      </div>
      <span className="sr-only">Loading the turf directory…</span>
    </div>
  );
}

/** Static fallback for the owner/admin management page. */
export function TurfManagerSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-8">
      <div aria-hidden className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-4">
          <div className="h-7 w-48 animate-pulse rounded-full bg-white/[0.08]" />
          <div className="h-12 w-64 max-w-full animate-pulse rounded-2xl bg-white/[0.08]" />
          <div className="h-5 w-full max-w-xl animate-pulse rounded-md bg-white/[0.06]" />
        </div>
        <div className="flex gap-3">
          <div className="h-11 w-28 animate-pulse rounded-full bg-white/[0.08]" />
          <div className="h-11 w-32 animate-pulse rounded-full bg-white/[0.06]" />
        </div>
      </div>
      <FilterBlockSkeleton />
      <TurfRowSkeleton count={3} />
      <span className="sr-only">Loading your turf listings…</span>
    </div>
  );
}

/** Loading placeholder for the create/edit form and its route fallback. */
export function TurfFormSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div aria-hidden className="space-y-4">
        <div className="h-5 w-32 animate-pulse rounded-md bg-white/[0.06]" />
        <div className="h-7 w-36 animate-pulse rounded-full bg-white/[0.08]" />
        <div className="h-12 w-72 max-w-full animate-pulse rounded-2xl bg-white/[0.08]" />
        <div className="h-5 w-full max-w-xl animate-pulse rounded-md bg-white/[0.06]" />
      </div>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          aria-hidden
          className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-7"
        >
          <div className="flex items-center gap-3">
            <div className="size-9 animate-pulse rounded-xl bg-white/[0.08]" />
            <div className="space-y-2">
              <div className="h-6 w-36 animate-pulse rounded-lg bg-white/[0.08]" />
              <div className="h-4 w-56 max-w-full animate-pulse rounded-md bg-white/[0.06]" />
            </div>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="h-12 animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-12 animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-12 animate-pulse rounded-xl bg-white/[0.06] sm:col-span-2" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading the turf form…</span>
    </div>
  );
}

/** Loading placeholder for the public turf details page. */
export function TurfDetailsSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex-1">
      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        <div aria-hidden className="h-5 w-52 animate-pulse rounded-md bg-white/[0.06]" />
        <div aria-hidden className="mt-6 space-y-4">
          <div className="flex gap-2">
            <div className="h-6 w-20 animate-pulse rounded-full bg-white/[0.08]" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-white/[0.08]" />
          </div>
          <div className="h-12 w-full max-w-lg animate-pulse rounded-2xl bg-white/[0.08]" />
          <div className="h-5 w-full max-w-md animate-pulse rounded-md bg-white/[0.06]" />
        </div>
        <div aria-hidden className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-10">
          <div className="space-y-6">
            <div className="aspect-[16/10] w-full animate-pulse rounded-3xl border border-white/[0.08] bg-white/[0.06]" />
            <div className="space-y-3 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6 sm:p-8">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-white/[0.08]" />
              <div className="h-4 w-full animate-pulse rounded-md bg-white/[0.06]" />
              <div className="h-4 w-11/12 animate-pulse rounded-md bg-white/[0.06]" />
              <div className="h-4 w-2/3 animate-pulse rounded-md bg-white/[0.06]" />
            </div>
          </div>
          <div className="space-y-4 rounded-3xl border border-white/[0.08] bg-navy-900/60 p-6 sm:p-7">
            <div className="h-12 w-36 animate-pulse rounded-xl bg-white/[0.08]" />
            <div className="h-4 w-24 animate-pulse rounded-md bg-white/[0.06]" />
            <div className="h-px w-full bg-white/[0.08]" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-28 w-full animate-pulse rounded-2xl bg-white/[0.06]" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading turf details…</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty and error states
// ---------------------------------------------------------------------------

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  /** Action buttons or links, usually Primary/Secondary button classes. */
  children?: ReactNode;
}

/** Friendly placeholder for an empty list (no turfs yet or no matches). */
export function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="rounded-3xl border border-dashed border-white/15 bg-navy-900/50 px-6 py-14 text-center sm:py-16">
      {icon ? (
        <span className="mx-auto grid size-14 place-items-center rounded-2xl border border-pitch-400/25 bg-pitch-400/10 text-pitch-400">
          {icon}
        </span>
      ) : null}
      <h3 className="mt-5 font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
        {title}
      </h3>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-mist-300">
        {description}
      </p>
      {children ? (
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {children}
        </div>
      ) : null}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Optional secondary actions (links, etc.). */
  children?: ReactNode;
}

/** Card shown when a request fails, with a retry action when possible. */
export function ErrorState({
  title = "Couldn't load turfs",
  message,
  onRetry,
  retryLabel = "Try again",
  children,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="mx-auto w-full max-w-lg rounded-3xl border border-red-400/25 bg-navy-900/80 p-8 text-center"
    >
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-400/10 text-red-300">
        <AlertCircleIcon className="size-6" />
      </span>
      <h3 className="mt-4 font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
        {title}
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-mist-300">{message}</p>
      {onRetry || children ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {onRetry ? (
            <button type="button" onClick={onRetry} className={PRIMARY_BUTTON}>
              <RefreshIcon className="size-4" />
              {retryLabel}
            </button>
          ) : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}
