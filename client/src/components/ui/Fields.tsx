"use client";

import {
  useId,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDownIcon } from "@/components/ui/Icons";

/** Shared control styling, matching FormField's input look. */
function controlClasses(hasError: boolean, extra = ""): string {
  return `w-full rounded-xl border bg-navy-950/70 text-base text-white transition placeholder:text-mist-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${
    hasError
      ? "border-red-400/70 focus:border-red-400 focus:ring-red-400/20"
      : "border-white/10 hover:border-white/20 focus:border-pitch-400 focus:ring-pitch-400/20"
  } ${extra}`;
}

function FieldMessages({
  hintId,
  errorId,
  hint,
  error,
}: {
  hintId: string;
  errorId: string;
  hint?: string;
  error?: string;
}) {
  if (hint && !error) {
    return (
      <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-mist-400">
        {hint}
      </p>
    );
  }

  if (error) {
    return (
      <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-300">
        {error}
      </p>
    );
  }

  return null;
}

interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

/** Accessible labelled dropdown with inline error/hint text. */
export function SelectField({
  label,
  error,
  hint,
  children,
  ...selectProps
}: SelectFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-mist-100">
        {label}
      </label>
      <div className="relative mt-2">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={controlClasses(Boolean(error), "appearance-none px-4 py-3 pr-10")}
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDownIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-mist-300"
        />
      </div>
      <FieldMessages hintId={hintId} errorId={errorId} hint={hint} error={error} />
    </div>
  );
}

interface TextareaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  label: string;
  error?: string;
  hint?: string;
}

/** Accessible labelled multi-line text input with inline error/hint text. */
export function TextareaField({
  label,
  error,
  hint,
  rows = 4,
  ...textareaProps
}: TextareaFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-mist-100">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={controlClasses(Boolean(error), "mt-2 min-h-24 resize-y px-4 py-3 leading-relaxed")}
        {...textareaProps}
      />
      <FieldMessages hintId={hintId} errorId={errorId} hint={hint} error={error} />
    </div>
  );
}
