import type { ReactNode } from "react";

interface SectionProps {
  title: string;
  description?: string;
  /** Optional right-hand action (usually a Link). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * The standard dashboard card: heading, optional description/action and
 * content. Every panel reuses it so the three dashboards look consistent.
 */
export function Section({
  title,
  description,
  action,
  children,
  className = "",
}: SectionProps) {
  return (
    <section
      className={`rounded-3xl border border-white/[0.08] bg-navy-900/70 p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
            {title}
          </h2>
          {description ? (
            <p className="mt-2 text-sm text-mist-400">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <div className="mt-5">{children}</div>
    </section>
  );
}
