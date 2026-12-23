import type { ReactNode } from "react";
import { LoaderIcon } from "@/components/ui/Icons";

interface AuthCardProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

/** Shared card shell for the login and registration pages. */
export function AuthCard({ eyebrow, title, description, children }: AuthCardProps) {
  return (
    <section className="w-full max-w-md rounded-[2rem] border border-white/10 bg-navy-900/85 p-6 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.85)] backdrop-blur sm:p-8">
      <p className="font-mono text-[10px] tracking-[0.25em] text-pitch-400 uppercase sm:text-[11px]">
        {eyebrow}
      </p>
      <h1 className="mt-3 font-display text-4xl leading-none font-bold tracking-wide text-white uppercase sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-mist-300">{description}</p>
      <div className="mt-7">{children}</div>
    </section>
  );
}

/** Loading placeholder with the same footprint as AuthCard (used in Suspense). */
export function AuthCardLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <section
      aria-busy="true"
      className="w-full max-w-md rounded-[2rem] border border-white/10 bg-navy-900/70 p-6 sm:p-8"
    >
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-16 text-center">
        <LoaderIcon className="size-7 animate-spin text-pitch-400" />
        <p className="text-sm font-medium text-mist-300">{label}</p>
      </div>
    </section>
  );
}
