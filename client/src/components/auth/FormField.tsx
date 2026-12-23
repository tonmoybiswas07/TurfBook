"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";

interface FormFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  /** Validation message shown under the input. */
  error?: string;
  /** Short helper text shown under the input (hidden while there is an error). */
  hint?: string;
  /** Optional control rendered inside the input on the right (e.g. show password). */
  trailing?: ReactNode;
}

/** Accessible labelled input with inline error and helper text. */
export function FormField({
  label,
  error,
  hint,
  trailing,
  ...inputProps
}: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;
  const padding = trailing ? "py-3 pr-12 pl-4" : "px-4 py-3";

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-mist-100">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full rounded-xl border bg-navy-950/70 text-base text-white transition placeholder:text-mist-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${padding} ${
            error
              ? "border-red-400/70 focus:border-red-400 focus:ring-red-400/20"
              : "border-white/10 hover:border-white/20 focus:border-pitch-400 focus:ring-pitch-400/20"
          }`}
          {...inputProps}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-2 flex items-center">
            {trailing}
          </div>
        ) : null}
      </div>
      {hint && !error ? (
        <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-mist-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
