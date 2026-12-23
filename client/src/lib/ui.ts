/**
 * Shared Tailwind class strings for the primary actions used across the turf
 * pages, so buttons stay visually consistent (same shape, focus ring, motion).
 */
export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full bg-pitch-500 px-5 py-2.5 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const DANGER_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

export const DANGER_OUTLINE_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full border border-red-400/30 bg-red-400/[0.06] px-4 py-2 text-sm font-semibold text-red-200 transition hover:border-red-400/50 hover:bg-red-400/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
