/**
 * Helpers for calendar-day and clock-time rules shared by slots and bookings.
 *
 * TurfBook venues are in India (IST, UTC+05:30). A slot's `date` is stored as
 * midnight UTC so one calendar day is always one exact value in MongoDB, and
 * "today" is calculated in IST so a booking cannot be made for a past day.
 */
export const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const IST_OFFSET_MINUTES = 5 * 60 + 30;

/** Converts "YYYY-MM-DD" to midnight UTC, or null for impossible dates. */
export function parseDateOnly(value: string): Date | null {
  if (!DATE_ONLY_PATTERN.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;

  // Rejects roll-over dates such as 2026-02-30.
  return date.toISOString().slice(0, 10) === value ? date : null;
}

/** Converts a stored slot date to its "YYYY-MM-DD" calendar key. */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's calendar date in India, for example "2026-12-23". */
export function todayDateOnly(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000)
    .toISOString()
    .slice(0, 10);
}

/** True when the stored slot date is before today (IST). */
export function isPastDateOnly(date: Date, now: Date = new Date()): boolean {
  return formatDateOnly(date) < todayDateOnly(now);
}

/** "HH:mm" -> minutes after midnight (used for window and overlap checks). */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * True when [aStart, aEnd) and [bStart, bEnd) share any minute.
 * Times are zero-padded "HH:mm" strings, so string comparison is chronological.
 */
export function doTimesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}
