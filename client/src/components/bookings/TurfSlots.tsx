"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SlotGridSkeleton } from "@/components/bookings/BookingStates";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  RefreshIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  dateKeyOffset,
  formatDateKey,
  formatSlotDuration,
  formatSlotTime,
  getPublicTurfSlots,
  isPastDateKey,
  isValidDateKey,
  relativeDayLabel,
  todayDateKey,
  upcomingDateKeys,
  type Slot,
} from "@/lib/bookings";
import { SECONDARY_BUTTON } from "@/lib/ui";
import { formatPrice, type Turf } from "@/lib/turfs";

interface SlotsState {
  requestKey: string;
  slots: Slot[];
  error: string | null;
}

interface TurfSlotsProps {
  turf: Turf;
  /** Optional ?date=YYYY-MM-DD from the page URL. */
  initialDate?: string;
}

const QUICK_DAY_COUNT = 5;

/**
 * Public slot picker shown on a turf's details page.
 * Players choose a date, see only open (available) slots and follow the
 * booking link to the confirmation page.
 */
export function TurfSlots({ turf, initialDate }: TurfSlotsProps) {
  const [todayKey] = useState(() => todayDateKey());
  const quickDates = useMemo(() => upcomingDateKeys(QUICK_DAY_COUNT), []);

  const [selectedDate, setSelectedDate] = useState(() => {
    if (
      isValidDateKey(initialDate) &&
      !isPastDateKey(initialDate, todayDateKey())
    ) {
      return initialDate;
    }
    return todayDateKey();
  });
  const [dateError, setDateError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SlotsState>({
    requestKey: "",
    slots: [],
    error: null,
  });

  const requestKey = `${turf.id}:${selectedDate}#${attempt}`;
  const loading = state.requestKey !== requestKey;
  const slots = loading ? [] : state.slots;
  const error = loading ? null : state.error;

  useEffect(() => {
    const controller = new AbortController();
    const key = `${turf.id}:${selectedDate}#${attempt}`;

    async function loadSlots() {
      try {
        const result = await getPublicTurfSlots(
          turf.id,
          selectedDate,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setState({ requestKey: key, slots: result, error: null });
      } catch (caught) {
        if (controller.signal.aborted) return;
        setState({
          requestKey: key,
          slots: [],
          error:
            caught instanceof ApiError
              ? caught.message
              : "Couldn't load slots. Please check your connection and try again.",
        });
      }
    }

    void loadSlots();
    return () => controller.abort();
  }, [turf.id, selectedDate, attempt]);

  function chooseDate(next: string) {
    if (!isValidDateKey(next)) {
      setDateError("Choose a valid date.");
      return;
    }
    if (isPastDateKey(next, todayKey)) {
      setDateError("Choose today or a future date to see bookable slots.");
      return;
    }
    setDateError(null);
    setSelectedDate(next);
  }

  const dateLabel = formatDateKey(selectedDate, { weekday: true });

  return (
    <section
      id="slots"
      aria-labelledby="slots-heading"
      className="mt-8 scroll-mt-24 rounded-3xl border border-pitch-400/20 bg-navy-900/70 p-5 sm:p-7"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-pitch-300 uppercase">
            <CalendarCheckIcon className="size-4" />
            Live availability
          </p>
          <h2
            id="slots-heading"
            className="mt-2 font-display text-3xl leading-none font-bold tracking-wide text-white uppercase sm:text-4xl"
          >
            Pick a date &amp; slot
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-mist-300">
            Open slots for {turf.name} appear below. Pick one to send a booking
            request — the final amount is confirmed on the next step.
          </p>
        </div>

        <div className="w-full shrink-0 lg:w-56">
          <label
            htmlFor="slot-date"
            className="block text-sm font-medium text-mist-100"
          >
            Choose a date
          </label>
          <input
            id="slot-date"
            type="date"
            value={selectedDate}
            min={todayKey}
            max={dateKeyOffset(90)}
            onChange={(event) => chooseDate(event.target.value)}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? "slot-date-error" : undefined}
            className={`mt-2 w-full rounded-xl border bg-navy-950/70 px-4 py-3 text-base text-white transition focus:outline-none focus:ring-2 sm:text-sm ${
              dateError
                ? "border-red-400/70 focus:border-red-400 focus:ring-red-400/20"
                : "border-white/10 hover:border-white/20 focus:border-pitch-400 focus:ring-pitch-400/20"
            }`}
          />
          {dateError ? (
            <p
              id="slot-date-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-300"
            >
              {dateError}
            </p>
          ) : null}
        </div>
      </div>

      <div
        role="group"
        aria-label="Quick date choices"
        className="mt-5 flex gap-2 overflow-x-auto pb-1"
      >
        {quickDates.map((dateKey) => {
          const active = dateKey === selectedDate;
          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => chooseDate(dateKey)}
              aria-pressed={active}
              className={`inline-flex shrink-0 flex-col items-start rounded-2xl border px-4 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 ${
                active
                  ? "border-pitch-400/50 bg-pitch-400/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-mist-200 hover:border-white/25 hover:bg-white/[0.06]"
              }`}
            >
              <span
                className={`font-mono text-[10px] tracking-[0.16em] uppercase ${
                  active ? "text-pitch-300" : "text-mist-400"
                }`}
              >
                {relativeDayLabel(dateKey, todayKey)}
              </span>
              <span className="mt-1 text-sm font-semibold">
                {formatDateKey(dateKey, { year: false })}
              </span>
            </button>
          );
        })}
      </div>

      <p
        role="status"
        aria-live="polite"
        className="mt-5 text-sm text-mist-300"
      >
        {loading
          ? "Checking availability…"
          : error
            ? "Couldn't load slots for this date."
            : slots.length === 0
              ? `No open slots on ${dateLabel}.`
              : `${slots.length} open slot${slots.length === 1 ? "" : "s"} on ${dateLabel}`}
      </p>

      <div className="mt-4">
        {loading ? (
          <SlotGridSkeleton count={6} />
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-5 text-sm text-red-100 sm:flex-row sm:items-center"
          >
            <p className="flex items-start gap-2.5">
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-red-300" />
              <span>{error}</span>
            </p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className={`${SECONDARY_BUTTON} shrink-0`}
            >
              <RefreshIcon className="size-4" />
              Try again
            </button>
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-9 text-center">
            <p className="font-display text-2xl leading-none font-bold tracking-wide text-white uppercase">
              No open slots
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-mist-300">
              Nothing is available for booking on {dateLabel}. Try another day —
              owners publish new slots regularly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {selectedDate !== todayKey ? (
                <button
                  type="button"
                  onClick={() => chooseDate(todayKey)}
                  className={SECONDARY_BUTTON}
                >
                  Jump to today
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => chooseDate(dateKeyOffset(1, new Date(`${todayKey}T12:00:00.000Z`)))}
                className={SECONDARY_BUTTON}
              >
                Try tomorrow
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((slot) => (
              <Link
                key={slot.id}
                href={`/turfs/${encodeURIComponent(turf.id)}/book?slotId=${encodeURIComponent(slot.id)}`}
                aria-label={`Book ${formatSlotTime(slot)} on ${dateLabel} for ${formatPrice(slot.price)}`}
                className="group flex flex-col gap-3 rounded-2xl border border-pitch-400/20 bg-pitch-400/[0.05] p-4 transition hover:border-pitch-400/50 hover:bg-pitch-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-pitch-300 uppercase">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-pitch-400"
                    />
                    Available
                  </span>
                  <span className="text-xs text-mist-400">
                    {formatSlotDuration(slot)}
                  </span>
                </div>
                <p className="font-display text-2xl leading-none font-bold tracking-wide text-white">
                  {formatSlotTime(slot)}
                </p>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-white">
                    {formatPrice(slot.price)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-300 transition group-hover:text-pitch-200">
                    Book slot
                    <ArrowRightIcon className="size-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
