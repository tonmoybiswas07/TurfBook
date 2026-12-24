"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { FormField } from "@/components/auth/FormField";
import {
  BookingListSkeleton,
  InlineError,
  NoticeBanner,
} from "@/components/bookings/BookingStates";
import { EmptyState, ErrorState } from "@/components/turfs/TurfStates";
import { Pagination } from "@/components/turfs/Pagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SelectField } from "@/components/ui/Fields";
import {
  ArrowRightIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import { ROLE_LABELS, type UserRole, type UserStatus } from "@/lib/auth";
import { formatTimestamp } from "@/lib/bookings";
import { isSessionEndingError } from "@/lib/turfs";
import {
  DEFAULT_USER_PAGE_SIZE,
  USER_ROLES,
  USER_ROLE_FILTERS,
  USER_STATUS_FILTERS,
  getUser,
  getUsers,
  isDefaultUserFilters,
  parseUserFilters,
  updateUserRole,
  updateUserStatus,
  userFiltersToHref,
  type ManagedUser,
  type ManagedUserDetail,
  type UserFiltersState,
  type UserListData,
  type UserRoleFilter,
  type UserStatusFilter,
} from "@/lib/users";
import {
  DANGER_OUTLINE_BUTTON,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/lib/ui";

const BASE_PATH = "/dashboard/admin/users";

interface LoadState {
  requestKey: string;
  data: UserListData | null;
  error: string | null;
}

/** One pending confirmation: a role change or a block/unblock. */
type PendingAction =
  | { kind: "role"; user: ManagedUser; nextRole: UserRole }
  | { kind: "status"; user: ManagedUser; nextStatus: UserStatus };

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  player: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  owner: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  admin: "border-violet-400/30 bg-violet-400/10 text-violet-200",
};

const STATUS_BADGE_CLASSES: Record<UserStatus, string> = {
  active: "border-pitch-400/30 bg-pitch-400/10 text-pitch-200",
  blocked: "border-red-400/30 bg-red-400/10 text-red-200",
};

/**
 * Admin user management table (Stage 6): server-side search, role/status
 * filters, pagination, a detail dialog and the role change / block controls.
 * Every mutation sends only the new value — the server owns the rules.
 * Wrap in <Suspense> (it reads the URL with useSearchParams).
 */
export function UserManager() {
  const { user: currentUser, clearSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const filters = useMemo(
    () => parseUserFilters(new URLSearchParams(queryString)),
    [queryString],
  );

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    data: null,
    error: null,
  });

  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const requestKey = `users:${queryString}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const data = loading ? null : state.data;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `users:${queryString}#${attempt}`;

    async function loadUsers() {
      try {
        const result = await getUsers(filters, controller.signal);
        if (controller.signal.aborted) return;

        // A page beyond the end (someone deleted users): jump to the last one.
        if (
          filters.page > 1 &&
          result.users.length === 0 &&
          result.pagination.totalPages > 0 &&
          filters.page > result.pagination.totalPages
        ) {
          router.replace(
            userFiltersToHref(BASE_PATH, {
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
              : "Couldn't load users. Please check your connection and try again.",
        });
      }
    }

    void loadUsers();
    return () => controller.abort();
  }, [filters, queryString, attempt, clearSession, router]);

  function pushFilters(next: Partial<UserFiltersState>) {
    router.push(userFiltersToHref(BASE_PATH, { ...filters, ...next }));
  }

  function openRoleDialog(user: ManagedUser, nextRole: UserRole) {
    setActionError(null);
    if (nextRole === user.role) return;
    setPending({ kind: "role", user, nextRole });
  }

  function openStatusDialog(user: ManagedUser, nextStatus: UserStatus) {
    setActionError(null);
    if (nextStatus === user.status) return;
    setPending({ kind: "status", user, nextStatus });
  }

  function closeDialog() {
    if (actionBusy) return;
    setPending(null);
    setActionError(null);
  }

  async function handleConfirmAction() {
    if (!pending || actionBusy) return;
    const target = pending;

    setActionBusy(true);
    setActionError(null);

    try {
      if (target.kind === "role") {
        await updateUserRole(target.user.id, target.nextRole);
        setActionMessage(
          `${target.user.name} is now a ${ROLE_LABELS[target.nextRole].toLowerCase()}.`,
        );
      } else {
        await updateUserStatus(target.user.id, target.nextStatus);
        setActionMessage(
          target.nextStatus === "blocked"
            ? `${target.user.name}'s account was blocked. Their session ends immediately.`
            : `${target.user.name}'s account was unblocked.`,
        );
      }

      setPending(null);
      setAttempt((value) => value + 1);
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }

      // 409/404 mean the world changed under us (self-protection rules,
      // a deleted user): refresh so the row shows the real state again.
      if (caught instanceof ApiError && (caught.status === 409 || caught.status === 404)) {
        setPending(null);
        setAttempt((value) => value + 1);
      }

      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Couldn't update this account. Please try again.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  const summary = data?.summary ?? null;
  const total = data?.pagination.total ?? 0;
  const hasFilters = !isDefaultUserFilters(filters);
  const pendingRoleSelectValue =
    pending?.kind === "role" ? pending.nextRole : null;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 6 · Admin user management
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            Manage users
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            Search every account, review roles and statuses, promote trusted
            owners and block anyone abusing the platform. Every change is
            checked by the server and written to the admin log.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/dashboard/admin" className={SECONDARY_BUTTON}>
            Admin overview
          </Link>
        </div>
      </header>

      {actionMessage ? (
        <NoticeBanner onDismiss={() => setActionMessage(null)}>
          {actionMessage}
        </NoticeBanner>
      ) : null}

      <section aria-label="Account summary">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                aria-hidden
                className="h-[82px] animate-pulse rounded-2xl border border-white/[0.08] bg-white/[0.05]"
              />
            ))}
            <span className="sr-only">Loading account summary…</span>
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <SummaryCard
              label="All accounts"
              value={summary.total}
              active={filters.role === "all" && filters.status === "all"}
              onClick={() => pushFilters({ role: "all", status: "all", page: 1 })}
            />
            {USER_ROLE_FILTERS.filter(
              (role): role is Exclude<UserRoleFilter, "all"> => role !== "all",
            ).map((role) => (
              <SummaryCard
                key={role}
                label={`${ROLE_LABELS[role]}s`}
                value={
                  role === "player"
                    ? summary.players
                    : role === "owner"
                      ? summary.owners
                      : summary.admins
                }
                active={filters.role === role}
                onClick={() => pushFilters({ role, page: 1 })}
              />
            ))}
            <SummaryCard
              label="Active"
              value={summary.active}
              active={filters.status === "active"}
              onClick={() => pushFilters({ status: "active", page: 1 })}
            />
            <SummaryCard
              label="Blocked"
              value={summary.blocked}
              active={filters.status === "blocked"}
              onClick={() => pushFilters({ status: "blocked", page: 1 })}
            />
          </div>
        ) : null}
      </section>

      {/* Keyed by the URL so the search draft resets when filters change
          from outside (chips, clear, browser back) — same pattern as
          TurfFilters. */}
      <UserFiltersPanel
        key={queryString}
        filters={filters}
        hasFilters={hasFilters}
        onApply={pushFilters}
      />

      <section aria-label="User list">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl leading-none font-bold tracking-wide text-white uppercase">
              {filters.role === "all"
                ? "All accounts"
                : `${ROLE_LABELS[filters.role]} accounts`}
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-sm text-mist-300"
            >
              {loading
                ? "Loading accounts…"
                : error
                  ? "Couldn't load accounts."
                  : `${total} account${total === 1 ? "" : "s"} shown`}
            </p>
          </div>
          <p className="text-xs text-mist-400">
            Newest accounts first · page size {DEFAULT_USER_PAGE_SIZE}
          </p>
        </div>

        {loading ? (
          <BookingListSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Couldn't load users"
            message={error}
            onRetry={() => setAttempt((value) => value + 1)}
          />
        ) : data && data.users.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title="No matching accounts"
              description="No accounts match this search and filter combination. Clear them to see everyone registered on TurfBook."
            >
              <Link href={BASE_PATH} className={PRIMARY_BUTTON}>
                Clear filters
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<UsersIcon className="size-6" />}
              title="No accounts yet"
              description="As soon as someone registers on TurfBook their account appears here, ready to be searched, promoted or blocked."
            >
              <Link href="/dashboard/admin" className={PRIMARY_BUTTON}>
                Admin overview
              </Link>
            </EmptyState>
          )
        ) : data ? (
          <>
            <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-navy-900/60">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  TurfBook accounts with role, status and management actions
                </caption>
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.03]">
                    <th scope="col" className="px-4 py-3.5 sm:px-5">
                      <span className="font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                        Account
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="hidden px-4 py-3.5 sm:table-cell sm:px-5"
                    >
                      <span className="font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                        Role
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="hidden px-4 py-3.5 sm:table-cell sm:px-5"
                    >
                      <span className="font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                        Status
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="hidden px-4 py-3.5 lg:table-cell lg:px-5"
                    >
                      <span className="font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                        Joined
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-right sm:px-5"
                    >
                      <span className="font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                        Actions
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((row) => (
                    <UserRow
                      key={row.id}
                      row={row}
                      isSelf={row.id === currentUser?.id}
                      busy={actionBusy}
                      pendingRole={
                        pending?.kind === "role" && pending.user.id === row.id
                          ? pending.nextRole
                          : null
                      }
                      onRoleChange={(role) => openRoleDialog(row, role)}
                      onStatusChange={(status) => openStatusDialog(row, status)}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8">
              <Pagination
                pagination={data.pagination}
                makeHref={(page) =>
                  userFiltersToHref(BASE_PATH, { ...filters, page })
                }
                itemLabel="accounts"
              />
            </div>
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={pending !== null}
        title={
          pending?.kind === "status"
            ? pending.nextStatus === "blocked"
              ? "Block this account?"
              : "Unblock this account?"
            : "Change this account's role?"
        }
        description={
          pending ? (
            <>
              <strong className="font-semibold text-white">
                {pending.user.name}
              </strong>{" "}
              ({pending.user.email}){" "}
              {pending.kind === "role" ? (
                <>
                  will become a{" "}
                  <strong className="font-semibold text-white">
                    {ROLE_LABELS[pending.nextRole].toLowerCase()}
                  </strong>
                  . Their existing session picks up the new permissions on its
                  next request.
                </>
              ) : pending.nextStatus === "blocked" ? (
                <>
                  will be blocked. They are signed out everywhere immediately
                  and cannot log in until an admin unblocks them.
                </>
              ) : (
                <>
                  will be unblocked and can sign in again.
                </>
              )}
              {pending.kind === "role" && pendingRoleSelectValue ? (
                <div className="mt-4">
                  <SelectField
                    label="New role"
                    value={pendingRoleSelectValue}
                    onChange={(event) => {
                      if (pending.kind === "role") {
                        setPending({
                          ...pending,
                          nextRole: event.target.value as UserRole,
                        });
                      }
                    }}
                  >
                    {USER_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </SelectField>
                </div>
              ) : null}
            </>
          ) : null
        }
        confirmLabel={
          pending?.kind === "status"
            ? pending.nextStatus === "blocked"
              ? "Block account"
              : "Unblock account"
            : "Change role"
        }
        busyLabel="Applying…"
        cancelLabel="Cancel"
        busy={actionBusy}
        error={actionError}
        onConfirm={() => void handleConfirmAction()}
        onCancel={closeDialog}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary chip
// ---------------------------------------------------------------------------

function SummaryCard({
  label,
  value,
  active,
  onClick,
}: {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`rounded-2xl border px-4 py-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
        active
          ? "border-pitch-400/45 bg-pitch-400/10"
          : "border-white/[0.08] bg-navy-900/60 hover:border-white/20 hover:bg-white/[0.04]"
      }`}
    >
      <span className="block font-display text-3xl leading-none font-bold text-white">
        {value}
      </span>
      <span className="mt-1.5 block font-mono text-[10px] tracking-[0.16em] text-mist-300 uppercase">
        {label}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Search + filter controls
// ---------------------------------------------------------------------------

/**
 * Search box, role dropdown and status dropdown. The parent renders this with
 * `key={queryString}`: when the applied URL filters change from outside the
 * panel remounts and its search draft starts fresh from `filters.search`.
 */
function UserFiltersPanel({
  filters,
  hasFilters,
  onApply,
}: {
  filters: UserFiltersState;
  hasFilters: boolean;
  onApply: (next: Partial<UserFiltersState>) => void;
}) {
  const [searchDraft, setSearchDraft] = useState(filters.search);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply({ search: searchDraft, page: 1 });
  }

  return (
    <section className="rounded-3xl border border-white/[0.08] bg-navy-900/60 p-5 sm:p-6">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
      >
        <FormField
          label="Search"
          type="search"
          name="search"
          placeholder="Name or email"
          maxLength={100}
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          trailing={<SearchIcon aria-hidden className="size-4 text-mist-400" />}
        />

        <SelectField
          label="Role"
          name="role"
          value={filters.role}
          onChange={(event) =>
            onApply({
              role: event.target.value as UserRoleFilter,
              page: 1,
            })
          }
        >
          {USER_ROLE_FILTERS.map((role) => (
            <option key={role} value={role}>
              {role === "all" ? "All roles" : ROLE_LABELS[role]}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Status"
          name="status"
          value={filters.status}
          onChange={(event) =>
            onApply({
              status: event.target.value as UserStatusFilter,
              page: 1,
            })
          }
        >
          {USER_STATUS_FILTERS.map((status) => (
            <option key={status} value={status}>
              {status === "all"
                ? "All statuses"
                : status === "active"
                  ? "Active"
                  : "Blocked"}
            </option>
          ))}
        </SelectField>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <button type="submit" className={`${PRIMARY_BUTTON} w-full sm:w-auto`}>
            <SearchIcon className="size-4" />
            Search
          </button>
          {hasFilters ? (
            <Link
              href={BASE_PATH}
              className={`${SECONDARY_BUTTON} w-full sm:w-auto`}
            >
              Clear
            </Link>
          ) : null}
        </div>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// One table row
// ---------------------------------------------------------------------------

function UserRow({
  row,
  isSelf,
  busy,
  pendingRole,
  onRoleChange,
  onStatusChange,
}: {
  row: ManagedUser;
  isSelf: boolean;
  busy: boolean;
  pendingRole: UserRole | null;
  onRoleChange: (role: UserRole) => void;
  onStatusChange: (status: UserStatus) => void;
}) {
  const initial = row.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <tr className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02]">
      <td className="px-4 py-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full border border-pitch-400/30 bg-pitch-400/15 font-display font-bold text-pitch-300 uppercase"
          >
            {initial}
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 truncate text-sm font-medium text-white">
              {row.name}
              {isSelf ? (
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9px] tracking-[0.14em] text-mist-300 uppercase">
                  You
                </span>
              ) : null}
            </p>
            <p className="truncate text-xs text-mist-400">{row.email}</p>
            {/* Role/status badges for the narrow screens where those columns hide. */}
            <div className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden">
              <RoleBadge role={row.role} />
              <StatusBadge status={row.status} />
            </div>
          </div>
        </div>
      </td>

      <td className="hidden px-4 py-4 align-middle sm:table-cell sm:px-5">
        <label className="sr-only" htmlFor={`role-${row.id}`}>
          Role for {row.name}
        </label>
        <select
          id={`role-${row.id}`}
          value={pendingRole ?? row.role}
          disabled={busy || isSelf}
          onChange={(event) =>
            onRoleChange(event.target.value as UserRole)
          }
          className="rounded-xl border border-white/10 bg-navy-950/70 px-3 py-2 text-sm text-white transition hover:border-white/20 focus:border-pitch-400 focus:ring-2 focus:ring-pitch-400/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {USER_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
        {isSelf ? (
          <p className="mt-1 text-[10px] text-mist-400">Your own account</p>
        ) : null}
      </td>

      <td className="hidden px-4 py-4 align-middle sm:table-cell sm:px-5">
        <StatusBadge status={row.status} />
      </td>

      <td className="hidden px-4 py-4 align-middle text-sm text-mist-300 lg:table-cell lg:px-5">
        {formatTimestamp(row.createdAt)}
      </td>

      <td className="px-4 py-4 text-right align-middle sm:px-5">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onStatusChange(row.status === "active" ? "blocked" : "active")}
            disabled={busy || (isSelf && row.status === "active")}
            title={
              isSelf && row.status === "active"
                ? "You cannot block your own admin account"
                : undefined
            }
            className={
              row.status === "active" ? DANGER_OUTLINE_BUTTON : SECONDARY_BUTTON
            }
          >
            {row.status === "active" ? "Block" : "Unblock"}
          </button>
          <UserDetailButton user={row} />
        </div>
      </td>
    </tr>
  );
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase ${ROLE_BADGE_CLASSES[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

function StatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase ${STATUS_BADGE_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

// ---------------------------------------------------------------------------
// User detail dialog
// ---------------------------------------------------------------------------

function UserDetailButton({ user }: { user: ManagedUser }) {
  const [detail, setDetail] = useState<ManagedUserDetail | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();

    async function loadDetail() {
      try {
        const result = await getUser(user.id, controller.signal);
        if (controller.signal.aborted) return;
        setDetail(result);
        setError(null);
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Couldn't load this account. Please try again.",
        );
      }
    }

    void loadDetail();
    return () => controller.abort();
  }, [open, user.id]);

  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${SECONDARY_BUTTON} px-4 py-2`}
      >
        Details
        <ArrowRightIcon className="size-4" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy-950/80 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`detail-title-${user.id}`}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-navy-900 p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pitch-400/15 text-pitch-400">
                  <UserIcon className="size-5" />
                </span>
                <div>
                  <h2
                    id={`detail-title-${user.id}`}
                    className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase"
                  >
                    Account details
                  </h2>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-mist-400 uppercase">
                    Safe profile · no secrets
                  </p>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close account details"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 text-mist-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            {error ? (
              <div className="mt-5">
                <InlineError>{error}</InlineError>
              </div>
            ) : !detail ? (
              <div role="status" aria-live="polite" className="mt-5 space-y-3">
                <div className="h-5 w-40 animate-pulse rounded-full bg-white/10" />
                <div className="h-5 w-56 animate-pulse rounded-full bg-white/10" />
                <div className="h-5 w-32 animate-pulse rounded-full bg-white/10" />
                <span className="sr-only">Loading account details…</span>
              </div>
            ) : (
              <dl className="mt-5 space-y-3.5 text-sm">
                <DetailRow label="Name" value={detail.name} />
                <DetailRow label="Email" value={detail.email} />
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-mist-400">Role</dt>
                  <dd>
                    <RoleBadge role={detail.role} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-mist-400">Status</dt>
                  <dd>
                    <StatusBadge status={detail.status} />
                  </dd>
                </div>
                <DetailRow
                  label="Joined"
                  value={formatTimestamp(detail.createdAt)}
                />
                <DetailRow
                  label="Bookings made"
                  value={String(detail.bookingCount)}
                />
                <DetailRow
                  label="Turfs owned"
                  value={String(detail.turfCount)}
                />
                <dd className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-mist-400">
                  <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-pitch-400" />
                  Password hashes and sign-in identifiers are never sent to the
                  browser.
                </dd>
              </dl>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-xs text-mist-400">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-white">
        {value}
      </dd>
    </div>
  );
}
