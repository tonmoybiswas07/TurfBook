"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  InlineError,
  NoticeBanner,
  SlotManagerSkeleton,
} from "@/components/bookings/BookingStates";
import { SlotStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { SlotEditForm, SlotForm } from "@/components/slots/SlotForm";
import { EmptyState, ErrorState } from "@/components/turfs/TurfStates";
import { Pagination } from "@/components/turfs/Pagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField } from "@/components/auth/FormField";
import { SelectField } from "@/components/ui/Fields";
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  CalendarClockIcon,
  CheckIcon,
  ClockIcon,
  LoaderIcon,
  LockIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  SLOT_STATUSES,
  SLOT_STATUS_META,
  deleteSlot,
  formatDateKey,
  formatSlotDuration,
  formatSlotTime,
  getManageableTurfs,
  getManagedSlots,
  isDefaultSlotFilters,
  isPastDateKey,
  isValidDateKey,
  parseSlotFilters,
  slotFiltersToHref,
  todayDateKey,
  updateSlot,
  type Slot,
  type SlotListData,
  type SlotStatus,
} from "@/lib/bookings";
import { formatPrice, isSessionEndingError, type Turf } from "@/lib/turfs";
import {
  DANGER_OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/lib/ui";

type ManagerRole = Extract<UserRole, "owner" | "admin">;

interface LoadState {
  requestKey: string;
  data: SlotListData | null;
  error: string | null;
}

interface BusyState {
  id: string;
  kind: "toggle";
}

interface SlotManagerProps {
  /** Owners manage slots for their own turfs; admins manage every slot. */
  role: ManagerRole;
}

const STATUS_FILTER_LABELS: Record<SlotStatus | "all", string> = {
  all: "All slots",
  available: "Available",
  booked: "Booked",
  blocked: "Blocked",
};

/**
 * Owner/admin slot management dashboard: create hourly slots, filter by turf,
 * date and status, edit available/blocked slots, block/reopen or delete them.
 * Wrap in <Suspense> — reads filters from the URL with useSearchParams.
 */
export function SlotManager({ role }: SlotManagerProps) {
  const { clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const queryKey = `slots:${role}:${queryString}`;
  const basePath = `/dashboard/${role}/slots`;
  const isAdmin = role === "admin";

  const filters = useMemo(
    () => parseSlotFilters(new URLSearchParams(queryString)),
    [queryString],
  );

  const createPanelRef = useRef<HTMLElement>(null);
  const [showCreate, setShowCreate] = useState(true);

  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [turfsLoaded, setTurfsLoaded] = useState(false);

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyState | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Slot | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const requestKey = `${queryKey}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  // Load the turfs this role can create slots for (own turfs for owners).
  useEffect(() => {
    const controller = new AbortController();

    async function loadTurfs() {
      try {
        const list = await getManageableTurfs(controller.signal);
        if (controller.signal.aborted) return;
        setTurfs(list);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (isSessionEndingError(caught)) {
          clearSession();
          return;
        }
        // The slot list below reports connection/server errors; the create
        // form simply stays unavailable when turfs can't be loaded.
        setTurfs([]);
      } finally {
        if (!controller.signal.aborted) setTurfsLoaded(true);
      }
    }

    void loadTurfs();
    return () => controller.abort();
  }, [clearSession]);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${queryKey}#${attempt}`;

    async function loadSlots() {
      try {
        const result = await getManagedSlots(filters, controller.signal);
        if (controller.signal.aborted) return;

        // Keep the page inside the real range after data changes.
        if (
          filters.page > 1 &&
          result.slots.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            slotFiltersToHref(basePath, {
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
              : "Couldn't load slots. Please check your connection and try again.",
        });
      }
    }

    void loadSlots();
    return () => controller.abort();
  }, [filters, queryKey, attempt, basePath, clearSession, router]);

  function pushFilters(next: Partial<typeof filters>) {
    router.push(slotFiltersToHref(basePath, { ...filters, ...next, page: 1 }));
  }

  function refreshSlots() {
    setAttempt((value) => value + 1);
  }

  function openCreateForm() {
    setShowCreate(true);
    requestAnimationFrame(() => {
      createPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function handleCreated() {
    setEditingId(null);
    refreshSlots();
  }

  function toggleEditing(slot: Slot) {
    setActionError(null);
    setEditingId((current) => (current === slot.id ? null : slot.id));
  }

  async function handleToggleStatus(slot: Slot) {
    if (busy) return;
    const nextStatus: SlotStatus =
      slot.status === "available" ? "blocked" : "available";

    setBusy({ id: slot.id, kind: "toggle" });
    setActionError(null);
    setActionMessage(null);

    try {
      const next = await updateSlot(slot.id, { status: nextStatus });
      setActionMessage(
        next.status === "blocked"
          ? `Slot on ${formatDateKey(next.date, { weekday: true })} (${formatSlotTime(next)}) for ${next.turf.name} is blocked and hidden from players.`
          : `Slot on ${formatDateKey(next.date, { weekday: true })} (${formatSlotTime(next)}) for ${next.turf.name} is open for booking again.`,
      );
      refreshSlots();
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      if (caught instanceof ApiError && caught.status === 409) {
        setEditingId(null);
        refreshSlots();
      }
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't update this slot. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  function openDeleteDialog(slot: Slot) {
    setDeleteError(null);
    setActionError(null);
    setActionMessage(null);
    setDeleteTarget(slot);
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
      await deleteSlot(target.id);
      setDeleteTarget(null);
      if (editingId === target.id) setEditingId(null);
      setActionMessage(
        `Slot on ${formatDateKey(target.date, { weekday: true })} (${formatSlotTime(target)}) for ${target.turf.name} was deleted.`,
      );

      const remainingOnPage = data
        ? data.slots.filter((slot) => slot.id !== target.id).length
        : 0;

      if (data && filters.page > 1 && remainingOnPage === 0) {
        // The current page is now empty: step back one page instead.
        router.replace(
          slotFiltersToHref(basePath, {
            ...filters,
            page: filters.page - 1,
          }),
        );
      } else {
        refreshSlots();
      }
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }
      if (caught instanceof ApiError && caught.status === 409) {
        refreshSlots();
      }
      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't delete this slot. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const total = data?.pagination.total ?? 0;
  const hasFilters = !isDefaultSlotFilters(filters);
  const todayKey = todayDateKey();
  const selectedTurf = turfs.find((turf) => turf.id === filters.turfId);
  const defaultTurfId =
    filters.turfId && selectedTurf ? filters.turfId : undefined;
  const noTurfs = turfsLoaded && turfs.length === 0;
  const bookingsHref = `/dashboard/${role}/bookings`;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 4 · {isAdmin ? "Admin" : "Owner"} slot management
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            {isAdmin ? "Manage all slots" : "Manage your slots"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            {isAdmin
              ? "Every hourly slot across TurfBook. Create, edit, block or remove slots — booked slots stay locked while a request is active."
              : "Publish hourly windows for players to book, block time you need for yourself and keep prices and opening hours in sync."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/turfs" className={SECONDARY_BUTTON}>
            <SearchIcon className="size-4" />
            View directory
          </Link>
          <Link href={bookingsHref} className={PRIMARY_BUTTON}>
            <UsersIcon className="size-4" />
            {isAdmin ? "All bookings" : "Booking requests"}
          </Link>
        </div>
      </header>

      {actionMessage ? (
        <NoticeBanner onDismiss={() => setActionMessage(null)}>
          {actionMessage}
        </NoticeBanner>
      ) : null}
      {actionError ? <InlineError>{actionError}</InlineError> : null}

      {noTurfs ? (
        <EmptyState
          icon={<PlusIcon className="size-6" />}
          title={
            isAdmin
              ? "No turfs to add slots to"
              : "Add a turf before creating slots"
          }
          description={
            isAdmin
              ? "Turf owners haven't published any venues yet. When they do, their hourly slots will appear here."
              : "Slots belong to a turf. Create your venue first, then publish hourly windows players can book."
          }
        >
          <Link
            href={`/dashboard/${role}/turfs/new`}
            className={PRIMARY_BUTTON}
          >
            <PlusIcon className="size-4" />
            Add a turf
          </Link>
        </EmptyState>
      ) : (
        <section
          ref={createPanelRef}
          aria-labelledby="create-slot-heading"
          className="scroll-mt-24 rounded-3xl border border-pitch-400/20 bg-navy-900/70 p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="create-slot-heading"
                className="flex items-center gap-2 font-display text-2xl leading-none font-bold tracking-wide text-white uppercase"
              >
                <CalendarClockIcon className="size-5 text-pitch-400" />
                Add a slot
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist-300">
                Slots must sit inside the turf&apos;s opening hours and
                can&apos;t overlap another slot on the same turf and date.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate((value) => !value)}
              aria-expanded={showCreate}
              aria-controls="create-slot-form"
              className={SECONDARY_BUTTON}
            >
              {showCreate ? (
                <>
                  <XIcon className="size-4" />
                  Hide form
                </>
              ) : (
                <>
                  <PlusIcon className="size-4" />
                  New slot
                </>
              )}
            </button>
          </div>

          {showCreate ? (
            <div id="create-slot-form" className="mt-6">
              {turfsLoaded ? (
                <SlotForm
                  turfs={turfs}
                  defaultTurfId={defaultTurfId}
                  defaultDate={filters.date || undefined}
                  onCreated={handleCreated}
                />
              ) : (
                <p role="status" className="text-sm text-mist-400">
                  Loading your turfs…
                </p>
              )}
            </div>
          ) : null}
        </section>
      )}

      <section
        aria-label="Slot filters"
        className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-end">
          <SelectField
            label="Filter by turf"
            value={filters.turfId}
            disabled={!turfsLoaded}
            onChange={(event) => pushFilters({ turfId: event.target.value })}
            hint={
              isAdmin
                ? "Every owner's slots are shown by default."
                : "Only slots for your own turfs are listed."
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

          <FormField
            label="Filter by date"
            type="date"
            value={filters.date}
            onChange={(event) => {
              const value = event.target.value;
              if (value && !isValidDateKey(value)) return;
              pushFilters({ date: value });
            }}
            hint="Leave empty to see every date."
          />

          {hasFilters ? (
            <Link
              href={basePath}
              className={`${SECONDARY_BUTTON} w-full lg:w-auto`}
            >
              <RefreshIcon className="size-4" />
              Clear filters
            </Link>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Filter by slot status"
          className="mt-5 flex flex-wrap gap-2"
        >
          {(["all", ...SLOT_STATUSES] as const).map((status) => {
            const active = filters.status === status;
            const meta = status === "all" ? null : SLOT_STATUS_META[status];
            return (
              <Link
                key={status}
                href={slotFiltersToHref(basePath, {
                  ...filters,
                  status,
                  page: 1,
                })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                  active
                    ? "border-pitch-400/50 bg-pitch-400/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-mist-200 hover:border-white/25 hover:bg-white/[0.06]"
                }`}
              >
                {meta ? (
                  <span
                    aria-hidden
                    className={`size-1.5 rounded-full ${meta.dotClassName}`}
                  />
                ) : null}
                {STATUS_FILTER_LABELS[status]}
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="slot-list-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="slot-list-heading"
              className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase"
            >
              {filters.status === "all"
                ? "Slot list"
                : `${SLOT_STATUS_META[filters.status].label} slots`}
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-mist-300"
            >
              {loading
                ? "Loading slots…"
                : error
                  ? "Couldn't load slots."
                  : `${total} slot${total === 1 ? "" : "s"}${
                      filters.date
                        ? ` · ${formatDateKey(filters.date, { weekday: true })}`
                        : ""
                    }${
                      selectedTurf
                        ? ` · ${selectedTurf.name}`
                        : filters.turfId
                          ? " · selected turf"
                          : ""
                    }`}
            </p>
          </div>
          {filters.status !== "all" ? (
            <p className="text-xs text-mist-400">
              {SLOT_STATUS_META[filters.status].description}
            </p>
          ) : null}
        </div>

        {loading ? (
          <SlotManagerSkeleton />
        ) : error ? (
          <ErrorState
            title="Couldn't load slots"
            message={error}
            onRetry={refreshSlots}
          />
        ) : data && data.slots.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title="No slots match these filters"
              description="No slots fit this turf, date and status combination. Clear the filters to see every slot you manage."
            >
              <Link href={basePath} className={PRIMARY_BUTTON}>
                <RefreshIcon className="size-4" />
                Clear filters
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<CalendarCheckIcon className="size-6" />}
              title="No slots yet"
              description={
                isAdmin
                  ? "No slots have been published yet. Add the first hourly window above for a turf on TurfBook."
                  : "Publish hourly windows for players to book. Use the form above — you can block or edit any slot before it gets booked."
              }
            >
              <button
                type="button"
                onClick={openCreateForm}
                className={PRIMARY_BUTTON}
              >
                <PlusIcon className="size-4" />
                Create a slot
              </button>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="space-y-4">
              {data.slots.map((slot) => {
                const editing =
                  editingId === slot.id && slot.status !== "booked";
                const past = isPastDateKey(slot.date, todayKey);
                const isToggling = busy?.id === slot.id;
                const turf = turfs.find((item) => item.id === slot.turf.id);
                const slotBookingsHref = `/dashboard/${role}/bookings?turfId=${encodeURIComponent(slot.turf.id)}`;

                return (
                  <article
                    key={slot.id}
                    className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 transition hover:border-white/15 sm:p-6"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <SlotStatusBadge status={slot.status} size="sm" />
                          {past ? (
                            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] text-mist-300 uppercase">
                              Past date
                            </span>
                          ) : null}
                          <span className="font-mono text-[10px] tracking-[0.12em] text-mist-400">
                            #{slot.id.slice(-6).toUpperCase()}
                          </span>
                        </div>

                        <h3 className="mt-2.5 font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
                          {formatDateKey(slot.date, { weekday: true })}
                        </h3>

                        <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mist-200">
                          <div className="flex items-center gap-2">
                            <dt className="sr-only">Time</dt>
                            <ClockIcon className="size-4 shrink-0 text-pitch-400" />
                            <dd>
                              {formatSlotTime(slot)}
                              <span className="ml-2 text-xs text-mist-400">
                                {formatSlotDuration(slot)}
                              </span>
                            </dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <dt className="sr-only">Price</dt>
                            <dd className="font-semibold text-white">
                              {formatPrice(slot.price)}
                            </dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <dt className="sr-only">Turf</dt>
                            <MapPinIcon className="size-4 shrink-0 text-pitch-400" />
                            <dd className="break-words">{slot.turf.name}</dd>
                          </div>
                        </dl>

                        <p className="mt-2.5 text-xs leading-relaxed text-mist-400">
                          {slot.status === "booked"
                            ? "This slot is held by a pending or approved booking, so it is locked from edits and deletion."
                            : SLOT_STATUS_META[slot.status].description}
                        </p>
                      </div>

                      {!editing ? (
                        <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col lg:items-stretch">
                          {slot.status === "booked" ? (
                            <>
                              <Link
                                href={slotBookingsHref}
                                className={`${SECONDARY_BUTTON} px-4 py-2`}
                              >
                                <UsersIcon className="size-4" />
                                Manage booking
                                <ArrowRightIcon className="size-4" />
                              </Link>
                              <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-mist-400">
                                <LockIcon className="size-3.5" />
                                Locked while booked
                              </span>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleEditing(slot)}
                                disabled={busy !== null}
                                className={`${SECONDARY_BUTTON} px-4 py-2`}
                              >
                                <PencilIcon className="size-4" />
                                Edit slot
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleStatus(slot)}
                                disabled={busy !== null}
                                className={`${SECONDARY_BUTTON} px-4 py-2`}
                              >
                                {isToggling ? (
                                  <>
                                    <LoaderIcon className="size-4 animate-spin" />
                                    {slot.status === "available"
                                      ? "Blocking…"
                                      : "Reopening…"}
                                  </>
                                ) : slot.status === "available" ? (
                                  <>
                                    <LockIcon className="size-4" />
                                    Block slot
                                  </>
                                ) : (
                                  <>
                                    <CheckIcon className="size-4" />
                                    Reopen slot
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteDialog(slot)}
                                disabled={busy !== null}
                                className={`${DANGER_OUTLINE_BUTTON} px-4 py-2`}
                              >
                                <TrashIcon className="size-4" />
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>

                    {editing ? (
                      <SlotEditForm
                        key={`${slot.id}:${slot.updatedAt}`}
                        slot={slot}
                        turf={turf}
                        onSaved={(updated) => {
                          setEditingId(null);
                          setActionError(null);
                          setActionMessage(
                            `Slot updated — ${formatDateKey(updated.date, { weekday: true })} at ${formatSlotTime(updated)} for ${updated.turf.name}.`,
                          );
                          refreshSlots();
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div className="mt-8">
              <Pagination
                pagination={data.pagination}
                makeHref={(page) =>
                  slotFiltersToHref(basePath, { ...filters, page })
                }
                itemLabel="slots"
              />
            </div>
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete slot?"
        description={
          deleteTarget ? (
            <>
              The{" "}
              <strong className="font-semibold text-white">
                {formatDateKey(deleteTarget.date, { weekday: true })},{" "}
                {formatSlotTime(deleteTarget)}
              </strong>{" "}
              slot for{" "}
              <strong className="font-semibold text-white">
                {deleteTarget.turf.name}
              </strong>{" "}
              will be removed permanently. Players will no longer be able to
              book it. This cannot be undone.
            </>
          ) : null
        }
        confirmLabel="Delete slot"
        busyLabel="Deleting…"
        cancelLabel="Keep slot"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
