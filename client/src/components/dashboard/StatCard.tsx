import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  /** Pre-formatted on the server — the client only displays it. */
  value: string | number;
  hint?: string;
  /** Optional status dot colour (Tailwind class such as "bg-amber-400"). */
  dotClassName?: string;
}

/** One KPI tile: big number, mono label and an optional hint line. */
export function StatCard({ label, value, hint, dotClassName }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-navy-900/60 px-4 py-3.5">
      <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-mist-300 uppercase">
        {dotClassName ? (
          <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${dotClassName}`} />
        ) : null}
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1.5 font-display text-3xl leading-none font-bold break-words text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-1.5 text-xs leading-snug text-mist-400">{hint}</p>
      ) : null}
    </div>
  );
}

interface StatGridProps {
  children: ReactNode;
  /** Tailwind grid classes — each dashboard picks its own column count. */
  className?: string;
}

/** Responsive grid shared by all three dashboards. */
export function StatGrid({ children, className = "" }: StatGridProps) {
  return (
    <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${className}`}>
      {children}
    </div>
  );
}
