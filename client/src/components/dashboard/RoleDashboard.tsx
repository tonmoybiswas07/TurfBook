"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { AdminPanel } from "@/components/dashboard/AdminPanel";
import { OwnerPanel } from "@/components/dashboard/OwnerPanel";
import { PlayerPanel } from "@/components/dashboard/PlayerPanel";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  CheckIcon,
  LayoutDashboardIcon,
  ShieldCheckIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import { ROLE_LABELS, type UserRole } from "@/lib/auth";
import {
  getAdminDashboard,
  getOwnerDashboard,
  getPlayerDashboard,
  type AdminDashboardData,
  type OwnerDashboardData,
  type PlayerDashboardData,
} from "@/lib/dashboard";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

/** The three dashboard payloads, narrowed by their literal `role` field. */
type DashboardData =
  | PlayerDashboardData
  | OwnerDashboardData
  | AdminDashboardData;

const ROLE_ICONS: Record<UserRole, typeof CalendarCheckIcon> = {
  player: CalendarCheckIcon,
  owner: LayoutDashboardIcon,
  admin: ShieldCheckIcon,
};

const ROLE_ACTIONS: Record<
  UserRole,
  {
    primary: { label: string; href: string };
    secondary: { label: string; href: string };
    subtitle: string;
  }
> = {
  player: {
    primary: { label: "My bookings", href: "/dashboard/player/bookings" },
    secondary: { label: "Browse turfs", href: "/turfs" },
    subtitle: "Browse venues, request open slots and track your bookings.",
  },
  owner: {
    primary: { label: "Manage slots", href: "/dashboard/owner/slots" },
    secondary: {
      label: "Booking requests",
      href: "/dashboard/owner/bookings",
    },
    subtitle: "Your turfs, slots and booking requests are live.",
  },
  admin: {
    primary: { label: "Manage users", href: "/dashboard/admin/users" },
    secondary: { label: "All bookings", href: "/dashboard/admin/bookings" },
    subtitle: "Full control over every account, turf and booking.",
  },
};

function formatMemberSince(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/**
 * Role dashboard (Stage 6): fetches GET /api/dashboard/<role> — which
 * re-checks the session and role server-side and counts every statistic
 * from MongoDB — then renders the matching panel plus the shared
 * "what you can do now" checklist and quick actions.
 */
export function RoleDashboard({ role }: { role: UserRole }) {
  const { clearSession } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        // Each loader calls its own endpoint; the server still verifies the
        // role, so a mismatch can never show another role's numbers.
        const result =
          role === "player"
            ? await getPlayerDashboard(controller.signal)
            : role === "owner"
              ? await getOwnerDashboard(controller.signal)
              : await getAdminDashboard(controller.signal);

        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (caught instanceof ApiError && caught.status === 401) {
          // Session expired or account deleted: RequireAuth will redirect.
          clearSession();
          return;
        }

        setError(
          caught instanceof ApiError
            ? caught.message
            : "Could not load your dashboard. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [role, attempt, clearSession]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="h-6 w-44 animate-pulse rounded-full bg-white/10" />
        <div className="h-12 w-80 max-w-full animate-pulse rounded-2xl bg-white/10" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl border border-white/10 bg-navy-900/60"
            />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-navy-900/60" />
          <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-navy-900/60" />
        </div>
        <span className="sr-only">Loading your dashboard…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-red-400/25 bg-navy-900/80 p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-400/10 text-red-300">
          <AlertCircleIcon className="size-6" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-wide text-white uppercase">
          Couldn&apos;t load dashboard
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-mist-300">
          {error ?? "Please try again."}
        </p>
        <button
          type="button"
          onClick={handleRetry}
          className="mt-6 inline-flex items-center justify-center rounded-full bg-pitch-500 px-6 py-3 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98]"
        >
          Try again
        </button>
      </div>
    );
  }

  const Icon = ROLE_ICONS[role];
  const actions = ROLE_ACTIONS[role];
  const account = data.user;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-pitch-400/30 bg-pitch-400/10 px-3.5 py-1.5 font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-pitch-400" />
            Stage 6 · {ROLE_LABELS[role]} workspace
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold tracking-tight text-white uppercase sm:text-5xl">
            {data.title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300 sm:text-base">
            {data.message}
          </p>
        </div>

        <div className="shrink-0 self-start rounded-2xl border border-pitch-400/25 bg-pitch-400/[0.07] px-4 py-3 sm:self-auto sm:text-right">
          <p className="font-mono text-[10px] tracking-[0.2em] text-pitch-300 uppercase">
            Access verified
          </p>
          <p className="mt-1 text-sm font-medium text-white">
            Signed in as {ROLE_LABELS[account.role]}
          </p>
        </div>
      </header>

      {/* The statistics, charts and recent lists for this role. */}
      {data.role === "player" ? (
        <PlayerPanel data={data} />
      ) : data.role === "owner" ? (
        <OwnerPanel data={data} />
      ) : (
        <AdminPanel data={data} />
      )}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-3xl border border-white/[0.08] bg-navy-900/70 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pitch-400/15 text-pitch-400">
              <Icon className="size-5" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
                What you can do now
              </h2>
              <p className="text-sm text-mist-400">{actions.subtitle}</p>
            </div>
          </div>

          <ul className="mt-6 space-y-3">
            {data.upcoming.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm text-mist-100"
              >
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pitch-400/15 text-pitch-400">
                  <CheckIcon className="size-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={actions.primary.href} className={PRIMARY_BUTTON}>
              {actions.primary.label}
              <ArrowRightIcon className="size-4" />
            </Link>
            <Link href={actions.secondary.href} className={SECONDARY_BUTTON}>
              {actions.secondary.label}
            </Link>
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/70 p-6 sm:p-7">
            <h2 className="font-mono text-[11px] tracking-[0.25em] text-mist-400 uppercase">
              Your account
            </h2>
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-mist-400">Name</dt>
                <dd className="mt-0.5 font-medium break-words text-white">
                  {account.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mist-400">Email</dt>
                <dd className="mt-0.5 font-medium break-words text-white">
                  {account.email}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-mist-400">Role</dt>
                  <dd className="mt-1">
                    <span className="inline-flex rounded-full border border-pitch-400/30 bg-pitch-400/10 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.16em] text-pitch-300 uppercase">
                      {account.role}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-mist-400">Status</dt>
                  <dd className="mt-1 font-medium text-white capitalize">
                    {account.status}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-mist-400">Member since</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {formatMemberSince(account.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-navy-900/70 p-6 sm:p-7">
            <div className="flex items-center gap-2.5 text-pitch-300">
              <ShieldCheckIcon className="size-5" />
              <h2 className="font-mono text-[11px] tracking-[0.25em] uppercase">
                Session security
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-mist-300">
              You are signed in with an HttpOnly cookie that page scripts cannot
              read. Your role and account status are checked by the API on every
              request, and every number above is counted from MongoDB live.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
