"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { AlertCircleIcon, LoaderIcon } from "@/components/ui/Icons";
import { DANGER_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  busyLabel?: string;
  cancelLabel?: string;
  /** Disables both buttons and shows a spinner while the action runs. */
  busy?: boolean;
  /** Error message shown inside the dialog when the action fails. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal used before destructive actions.
 * - Focus moves to Cancel when opened and returns to the trigger on close.
 * - Escape cancels, Tab stays inside the dialog, clicking the backdrop cancels.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  busyLabel = "Working…",
  cancelLabel = "Cancel",
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Keep the latest callbacks/state in refs so the open/close effect only
  // runs when `open` changes (and does not steal focus on every re-render).
  const onCancelRef = useRef(onCancel);
  const busyRef = useRef(busy);
  useEffect(() => {
    onCancelRef.current = onCancel;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!busyRef.current) {
          event.preventDefault();
          onCancelRef.current();
        }
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-navy-950/80 p-5 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-navy-900 p-6 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)] sm:p-7"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-red-400/10 text-red-300">
          <AlertCircleIcon className="size-6" />
        </span>

        <h2
          id={titleId}
          className="mt-4 font-display text-3xl leading-none font-bold tracking-wide text-white uppercase"
        >
          {title}
        </h2>
        <div id={descriptionId} className="mt-3 text-sm leading-relaxed text-mist-300">
          {description}
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            <p>{error}</p>
          </div>
        ) : null}

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={SECONDARY_BUTTON}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={DANGER_BUTTON}
          >
            {busy ? (
              <>
                <LoaderIcon className="size-4 animate-spin" />
                {busyLabel}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
