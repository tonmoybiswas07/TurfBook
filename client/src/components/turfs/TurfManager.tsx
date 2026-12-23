"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  CheckIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  XIcon,
} from "@/components/ui/Icons";
import { ManagedTurfCard } from "@/components/turfs/ManagedTurfCard";
import { Pagination } from "@/components/turfs/Pagination";
import { TurfFilters } from "@/components/turfs/TurfFilters";
import {
  EmptyState,
  ErrorState,
  TurfRowSkeleton,
} from "@/components/turfs/TurfStates";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  deleteTurf,
  filtersToHref,
  getManagedTurfs,
  isDefaultFilters,
  isSessionEndingError,
  parseTurfFilters,
  type Turf,
  type TurfFiltersState,
  type TurfListData,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type ManagerRole = Extract<UserRole, "owner" | "admin">;

interface LoadState {
  requestKey: string;
  data: TurfListData | null;
  error: string | null;
}

interface TurfManagerProps {
  /** Owners manage their own turfs; admins manage every turf. */
  role: ManagerRole;
}

/**
 * Owner/admin turf management list.
 * Wrap this component in <Suspense> — it reads filters from the URL with
 * useSearchParams.
 */
export function TurfManager({ role }: TurfManagerProps) {
  const { clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const queryKey = `manage:${role}:${queryString}`;
  const basePath = `/dashboard/${role}/turfs`;

  const filters = useMemo(
    () =>
      parseTurfFilters(new URLSearchParams(queryString), {
        includeStatus: true,
      }),
    [queryString],
  );

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const [deleteTarget, setDeleteTarget] = useState<Turf | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [dismissedNotice, setDismissedNotice] = useState<string | null>(null);

  const requestKey = `${queryKey}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `${queryKey}#${attempt}`;

    async function loadTurfs() {
      try {
        const result = await getManagedTurfs(filters, controller.signal);
        if (controller.signal.aborted) return;

        // Keep the page inside the real range after data changes.
        if (
          filters.page > 1 &&
          result.turfs.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            filtersToHref(
              basePath,
              { ...filters, page: result.pagination.totalPages },
              true,
            ),
          );
          return;
        }

        setState({ requestKey: key, data: result, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (isSessionEndingError(caught)) {
          // Session expired or account blocked: RequireAuth redirects to login.
          clearSession();
          return;
        }

        setState({
          requestKey: key,
          data: null,
          error:
            caught instanceof ApiError
              ? caught.message
              : "Couldn't load your turfs. Please check your connection and try again.",
        });
      }
    }

    void loadTurfs();
    return () => controller.abort();
  }, [filters, queryKey, attempt, basePath, clearSession, router]);

  const notice = searchParams.get("notice");
  const noticeText =
    notice === "created"
      ? "Turf created. It is saved and ready in your dashboard."
      : notice === "updated"
        ? "Turf changes saved."
        : null;
  const showNotice = noticeText !== null && dismissedNotice !== notice;
  const bannerText = showNotice ? noticeText : actionMessage;

  function dismissBanner() {
    if (showNotice) setDismissedNotice(notice);
    setActionMessage(null);
  }

  function handleApply(next: TurfFiltersState) {
    router.push(filtersToHref(basePath, next, true));
  }

  function handleReset() {
    router.push(basePath);
  }

  function makePageHref(page: number): string {
    return filtersToHref(basePath, { ...filters, page }, true);
  }

  function openDeleteDialog(turf: Turf) {
    setDeleteError(null);
    setActionMessage(null);
    setDeleteTarget(turf);
  }

  function closeDeleteDialog() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;

    const target = deleteTarget;
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteTurf(target.id);
      setDeleteTarget(null);
      setActionMessage(`"${target.name}" was deleted.`);

      const remainingOnPage = data
        ? data.turfs.filter((turf) => turf.id !== target.id).length
        : 0;

      if (data && filters.page > 1 && remainingOnPage === 0) {
        // The current page is now empty: step back one page instead.
        router.replace(
          filtersToHref(basePath, { ...filters, page: filters.page - 1 }, true),
        );
      } else {
        setAttempt((value) => value + 1);
      }
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't delete this turf. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const isAdmin = role === "admin";
  const total = data?.pagination.total ?? 0;
  const hasAnyFilter = !isDefaultFilters(filters, true);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 3 · {isAdmin ? "Admin" : "Owner"} turf management
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            {isAdmin ? "Manage all turfs" : "Manage your turfs"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            {isAdmin
              ? "Every listing on TurfBook — public or hidden. Edit details, change visibility or remove a venue."
              : "Publish your venues, keep prices and hours up to date and choose what players see in the public directory."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            <SearchIcon className="size-4" />
            View directory
          </Link>
          <Link href={`${basePath}/new`} className={PRIMARY_BUTTON}>
            <PlusIcon className="size-4" />
            Add turf
          </Link>
        </div>
      </header>

      {bannerText ? (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-2xl border border-pitch-400/30 bg-pitch-400/10 px-4 py-3.5 text-sm text-pitch-100"
        >
          <p className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pitch-400/20 text-pitch-300">
              <CheckIcon className="size-3.5" />
            </span>
            <span>{bannerText}</span>
          </p>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss message"
            className="grid size-7 shrink-0 place-items-center rounded-full text-pitch-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      ) : null}

      <TurfFilters
        key={queryKey}
        values={filters}
        onApply={handleApply}
        onReset={handleReset}
        includeStatus
      />

      <section aria-label="Turf listings">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              {isAdmin ? "All listings" : "Your listings"}
            </h2>
            <p role="status" aria-live="polite" className="mt-2 text-sm text-mist-300">
              {loading
                ? "Loading turfs…"
                : error
                  ? "Couldn't load turfs."
                  : `${total} turf${total === 1 ? "" : "s"} ${isAdmin ? "on TurfBook" : "in your account"}`}
            </p>
          </div>
          {hasAnyFilter ? (
            <p className="text-xs text-mist-400">
              Filters are active — Reset shows every turf again.
            </p>
          ) : null}
        </div>

        {loading ? (
          <TurfRowSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Couldn't load turfs"
            message={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : data && data.turfs.length === 0 ? (
          hasAnyFilter ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title="No turfs match"
              description="No listings fit these search terms or filters. Try a wider price range or clear the filters to see everything."
            >
              <button type="button" onClick={handleReset} className={PRIMARY_BUTTON}>
                <RefreshIcon className="size-4" />
                Clear filters
              </button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<PlusIcon className="size-6" />}
              title={isAdmin ? "No turfs on TurfBook yet" : "No turfs yet"}
              description={
                isAdmin
                  ? "Turf owners haven't published any venues yet. When they do, every listing will appear here for review and management."
                  : "Create your first listing to appear in the public directory. Add your address, sports, price and opening hours — you can change anything later."
              }
            >
              <Link href={`${basePath}/new`} className={PRIMARY_BUTTON}>
                <PlusIcon className="size-4" />
                Add your first turf
              </Link>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="space-y-4">
              {data.turfs.map((turf) => (
                <ManagedTurfCard
                  key={turf.id}
                  turf={turf}
                  role={role}
                  onDelete={openDeleteDialog}
                />
              ))}
            </div>
            <div className="mt-8">
              <Pagination pagination={data.pagination} makeHref={makePageHref} />
            </div>
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete turf?"
        description={
          deleteTarget ? (
            <>
              <strong className="font-semibold text-white">{deleteTarget.name}</strong>{" "}
              will be permanently removed from TurfBook, including its public
              details page. This action cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Delete turf"
        busyLabel="Deleting…"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
