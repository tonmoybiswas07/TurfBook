"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Pagination } from "@/components/turfs/Pagination";
import { TurfCard } from "@/components/turfs/TurfCard";
import { TurfFilters } from "@/components/turfs/TurfFilters";
import {
  EmptyState,
  ErrorState,
  TurfGridSkeleton,
} from "@/components/turfs/TurfStates";
import { RefreshIcon, SearchIcon } from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  countActiveFilters,
  filtersToHref,
  getPublicTurfs,
  parseTurfFilters,
  type TurfFiltersState,
  type TurfListData,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

interface LoadState {
  /** `${queryKey}#${attempt}` of the request this result belongs to. */
  requestKey: string;
  data: TurfListData | null;
  error: string | null;
}

/**
 * Public turf directory: search, filters, sorting and pagination.
 * All state lives in the URL so results can be shared and browser
 * back/forward works. Wrap this component in <Suspense> (it reads
 * useSearchParams).
 */
export function TurfBrowse() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const queryKey = `public:${queryString}`;

  const filters = useMemo(
    () => parseTurfFilters(new URLSearchParams(queryString)),
    [queryString],
  );

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const requestKey = `${queryKey}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `${queryKey}#${attempt}`;

    async function loadTurfs() {
      try {
        const result = await getPublicTurfs(filters, controller.signal);
        if (controller.signal.aborted) return;

        // A page past the end (for example after turfs were hidden) jumps to
        // the last page that actually has results.
        if (
          filters.page > 1 &&
          result.turfs.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            filtersToHref("/turfs", {
              ...filters,
              page: result.pagination.totalPages,
            }),
          );
          return;
        }

        setState({ requestKey: key, data: result, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;
        setState({
          requestKey: key,
          data: null,
          error:
            caught instanceof ApiError
              ? caught.message
              : "Couldn't load turfs. Please check your connection and try again.",
        });
      }
    }

    void loadTurfs();
    return () => controller.abort();
  }, [filters, queryKey, attempt, router]);

  function handleApply(next: TurfFiltersState) {
    router.push(filtersToHref("/turfs", next));
  }

  function handleReset() {
    router.push("/turfs");
  }

  function makePageHref(page: number): string {
    return filtersToHref("/turfs", { ...filters, page });
  }

  const hasNarrowingFilters = countActiveFilters(filters) > 0;
  const total = data?.pagination.total ?? 0;

  return (
    <div className="flex-1">
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div
          aria-hidden
          className="bg-pitch-grid absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_20%_20%,black,transparent)]"
        />
        <div aria-hidden className="hero-glow pointer-events-none absolute inset-0 opacity-60" />

        <div className="relative mx-auto w-full max-w-7xl px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12 lg:px-10">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-4 py-1.5 font-mono text-[10px] font-medium tracking-[0.22em] text-pitch-300 uppercase sm:text-[11px]">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Turf directory
          </p>
          <h1 className="mt-5 font-display text-5xl leading-[0.9] font-extrabold tracking-tight text-white uppercase sm:text-6xl lg:text-7xl">
            Find your next{" "}
            <span className="text-pitch-400 italic">pitch.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist-300">
            Search verified sports turfs by city, sport and hourly price.
            Compare opening hours and amenities, then pick your venue.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        <TurfFilters
          key={queryKey}
          values={filters}
          onApply={handleApply}
          onReset={handleReset}
        />

        <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase sm:text-4xl">
              Available turfs
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-mist-300"
            >
              {loading
                ? "Searching turfs…"
                : error
                  ? "Couldn't load results."
                  : `${total} turf${total === 1 ? "" : "s"} found`}
            </p>
          </div>
          {hasNarrowingFilters ? (
            <p className="text-xs text-mist-400">
              Use Reset in the filters above to see every turf again.
            </p>
          ) : null}
        </div>

        <div className="mt-6">
          {loading ? (
            <TurfGridSkeleton count={6} />
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={() => setAttempt((value) => value + 1)}
            />
          ) : data && data.turfs.length === 0 ? (
            hasNarrowingFilters ? (
              <EmptyState
                icon={<SearchIcon className="size-6" />}
                title="No turfs match"
                description="Try a different city, sport or price range, or clear your filters to browse every listed turf."
              >
                <button type="button" onClick={handleReset} className={PRIMARY_BUTTON}>
                  <RefreshIcon className="size-4" />
                  Clear filters
                </button>
              </EmptyState>
            ) : (
              <EmptyState
                icon={<SearchIcon className="size-6" />}
                title="No turfs listed yet"
                description="Owners haven't published any turfs in the directory yet. Check back soon — new venues are on the way."
              >
                <Link href="/" className={SECONDARY_BUTTON}>
                  Back to home
                </Link>
              </EmptyState>
            )
          ) : data ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.turfs.map((turf) => (
                  <TurfCard key={turf.id} turf={turf} />
                ))}
              </div>
              <div className="mt-8">
                <Pagination
                  pagination={data.pagination}
                  makeHref={makePageHref}
                />
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
