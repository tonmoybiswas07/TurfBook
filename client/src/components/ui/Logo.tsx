/**
 * TurfBook brand mark: a small pitch icon inside a green tile, followed by the
 * condensed wordmark ("TURF" in white, "BOOK" in pitch green).
 */
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-pitch-500 text-navy-950 shadow-[0_10px_30px_-10px_rgba(16,185,129,0.8)]">
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
          <path d="M12 4.5v15" />
          <circle cx="12" cy="12" r="3.25" />
          <path d="M3 9h2.5v6H3M21 9h-2.5v6H21" />
        </svg>
      </span>
      <span className="font-display text-[1.7rem] leading-none font-extrabold tracking-wide text-white uppercase">
        Turf<span className="text-pitch-400">Book</span>
      </span>
    </span>
  );
}
