"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { TurfForm } from "@/components/turfs/TurfForm";
import { ErrorState, TurfFormSkeleton } from "@/components/turfs/TurfStates";
import { ArrowLeftIcon, PlusIcon } from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import type { UserRole } from "@/lib/auth";
import {
  getManagedTurf,
  isSessionEndingError,
  isValidTurfId,
  type Turf,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type FormRole = Extract<UserRole, "owner" | "admin">;

interface TurfFormPageProps {
  role: FormRole;
  mode: "create" | "edit";
  /** Required when mode is "edit". */
  turfId?: string;
}

type LoadErrorKind = "forbidden" | "notfound" | "other";

interface LoadError {
  kind: LoadErrorKind;
  message: string;
}

interface LoadState {
  requestKey: string;
  turf: Turf | null;
  error: LoadError | null;
}

/**
 * Route-level wrapper for the create/edit pages.
 * Create renders the form directly; edit first fetches the manageable turf
 * (GET /api/turfs/manage/:id) so a 403/404 gets a clear message instead of an
 * empty form.
 */
export function TurfFormPage({ role, mode, turfId }: TurfFormPageProps) {
  const basePath = `/dashboard/${role}/turfs`;

  if (mode === "create") {
    return <TurfForm mode="create" role={role} />;
  }

  return (
    <EditTurfForm
      role={role}
      turfId={turfId ?? ""}
      basePath={basePath}
    />
  );
}

function EditTurfForm({
  role,
  turfId,
  basePath,
}: {
  role: FormRole;
  turfId: string;
  basePath: string;
}) {
  const { clearSession } = useAuth();
  const isValidId = isValidTurfId(turfId);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({
    requestKey: "",
    turf: null,
    error: null,
  });

  const requestKey = `${turfId}#${attempt}`;
  const loading = isValidId && state.requestKey !== requestKey;

  useEffect(() => {
    if (!isValidId) return;

    const controller = new AbortController();
    const key = `${turfId}#${attempt}`;

    async function loadTurf() {
      try {
        const turf = await getManagedTurf(turfId, controller.signal);
        if (controller.signal.aborted) return;
        setState({ requestKey: key, turf, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;

        if (isSessionEndingError(caught)) {
          // Session expired or account blocked: RequireAuth will redirect.
          clearSession();
          return;
        }

        if (caught instanceof ApiError && caught.status === 403) {
          setState({
            requestKey: key,
            turf: null,
            error: {
              kind: "forbidden",
              message:
                caught.message ||
                "You don't have permission to edit this turf.",
            },
          });
          return;
        }

        if (caught instanceof ApiError && caught.status === 404) {
          setState({
            requestKey: key,
            turf: null,
            error: {
              kind: "notfound",
              message: caught.message || "Turf not found.",
            },
          });
          return;
        }

        setState({
          requestKey: key,
          turf: null,
          error: {
            kind: "other",
            message:
              caught instanceof ApiError
                ? caught.message
                : "Couldn't load this turf. Please check your connection and try again.",
          },
        });
      }
    }

    void loadTurf();
    return () => controller.abort();
  }, [turfId, isValidId, attempt, clearSession]);

  if (loading) {
    return <TurfFormSkeleton />;
  }

  const error: LoadError | null = isValidId
    ? state.error
    : { kind: "notfound", message: "Turf not found." };

  if (error) {
    const title =
      error.kind === "forbidden"
        ? "You can't edit this turf"
        : error.kind === "notfound"
          ? "Turf not found"
          : "Couldn't load this turf";

    return (
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href={basePath}
          className="inline-flex items-center gap-2 rounded-full py-1 text-sm font-medium text-mist-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch-400"
        >
          <ArrowLeftIcon className="size-4" />
          Back to listings
        </Link>

        <div className="mt-6">
          <ErrorState
            title={title}
            message={error.message}
            onRetry={
              error.kind === "other"
                ? () => setAttempt((value) => value + 1)
                : undefined
            }
          >
            <Link href={basePath} className={SECONDARY_BUTTON}>
              Back to listings
            </Link>
            {error.kind === "notfound" ? (
              <Link href={`${basePath}/new`} className={PRIMARY_BUTTON}>
                <PlusIcon className="size-4" />
                Add a new turf
              </Link>
            ) : null}
          </ErrorState>
        </div>
      </div>
    );
  }

  if (!state.turf) return null;

  return (
    <TurfForm
      key={state.turf.id}
      mode="edit"
      role={role}
      turfId={state.turf.id}
      initialTurf={state.turf}
    />
  );
}
