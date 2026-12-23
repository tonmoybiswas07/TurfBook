const UNIT_TO_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

/**
 * Converts a short duration such as "7d", "12h", "30m" or "3600s" into
 * milliseconds. Used for cookie lifetimes that must match the JWT lifetime.
 */
export function durationToMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());

  if (!match) {
    throw new Error(
      `Invalid duration "${duration}". Expected a value like "7d", "12h", "30m" or "3600s".`,
    );
  }

  const amount = Number(match[1]);
  const unit = match[2] as string;

  return amount * UNIT_TO_MS[unit];
}
