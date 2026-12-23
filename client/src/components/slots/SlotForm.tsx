"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { FormField } from "@/components/auth/FormField";
import { InlineError } from "@/components/bookings/BookingStates";
import { SelectField } from "@/components/ui/Fields";
import {
  CalendarCheckIcon,
  LoaderIcon,
  PlusIcon,
  XIcon,
} from "@/components/ui/Icons";
import { ApiError } from "@/lib/api";
import {
  MAX_SLOT_PRICE,
  SLOT_EDITABLE_STATUSES,
  createSlot,
  isPastDateKey,
  isValidDateKey,
  slotDurationMinutes,
  todayDateKey,
  updateSlot,
  validateSlotTimes,
  type Slot,
  type SlotEditableStatus,
  type SlotUpdatePayload,
} from "@/lib/bookings";
import {
  formatPrice,
  formatTime,
  isSessionEndingError,
  isValidPriceText,
  type Turf,
} from "@/lib/turfs";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/lib/ui";

type SlotField =
  | "turfId"
  | "date"
  | "startTime"
  | "endTime"
  | "price"
  | "status";

type FieldErrors = Partial<Record<SlotField, string>>;

const SLOT_FIELDS: readonly SlotField[] = [
  "turfId",
  "date",
  "startTime",
  "endTime",
  "price",
  "status",
];

/** Extracts per-field API validation messages; unknown fields are ignored. */
function mapApiFieldErrors(caught: ApiError): FieldErrors {
  const mapped: FieldErrors = {};
  for (const error of caught.errors) {
    if (
      (SLOT_FIELDS as readonly string[]).includes(error.field) &&
      mapped[error.field as SlotField] === undefined
    ) {
      mapped[error.field as SlotField] = error.message;
    }
  }
  return mapped;
}

/** "HH:mm" + minutes -> "HH:mm" (capped at 23:59 for safety). */
function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return time;
  const total = Math.min(hours * 60 + mins + minutes, 23 * 60 + 59);
  const nextHours = String(Math.floor(total / 60)).padStart(2, "0");
  const nextMinutes = String(total % 60).padStart(2, "0");
  return `${nextHours}:${nextMinutes}`;
}

/** Default one-hour window inside the turf's opening hours. */
function defaultTimes(turf: Turf | undefined): {
  startTime: string;
  endTime: string;
} {
  if (!turf) return { startTime: "07:00", endTime: "08:00" };
  const startTime = turf.openTime;
  const oneHourLater = addMinutes(startTime, 60);
  const endTime = oneHourLater <= turf.closeTime ? oneHourLater : turf.closeTime;
  return { startTime, endTime };
}

// ---------------------------------------------------------------------------
// Create form
// ---------------------------------------------------------------------------

interface SlotFormProps {
  /** Turfs the signed-in owner/admin may add slots to. */
  turfs: Turf[];
  /** Optional defaults taken from the current URL filters. */
  defaultTurfId?: string;
  defaultDate?: string;
  /** Called after the slot is created; the form stays ready for the next one. */
  onCreated: (slot: Slot) => void;
}

const STATUS_LABELS: Record<SlotEditableStatus, string> = {
  available: "Available — open for booking",
  blocked: "Blocked — hidden from players",
};

/**
 * Create-slot form for the owner/admin slot dashboard.
 * The server decides ownership, opening hours, overlaps and default price.
 */
export function SlotForm({
  turfs,
  defaultTurfId,
  defaultDate,
  onCreated,
}: SlotFormProps) {
  const { clearSession } = useAuth();

  const initialTurf =
    turfs.find((turf) => turf.id === defaultTurfId) ?? turfs[0];
  const initialTimes = defaultTimes(initialTurf);

  const [turfId, setTurfId] = useState(initialTurf?.id ?? "");
  const [date, setDate] = useState(
    defaultDate && isValidDateKey(defaultDate)
      ? defaultDate
      : todayDateKey(),
  );
  const [startTime, setStartTime] = useState(initialTimes.startTime);
  const [endTime, setEndTime] = useState(initialTimes.endTime);
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<SlotEditableStatus>("available");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedTurf = turfs.find((turf) => turf.id === turfId);

  if (turfs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-6 text-sm text-mist-300">
        You don&apos;t manage any turfs yet. Add a turf first to start
        publishing hourly slots.
      </div>
    );
  }

  function chooseTurf(nextTurfId: string) {
    setTurfId(nextTurfId);
    setErrors((current) => ({ ...current, turfId: undefined }));

    // Snap the suggested times into the newly chosen turf's opening hours
    // when the current times are missing or outside them.
    const turf = turfs.find((item) => item.id === nextTurfId);
    if (!turf) return;
    if (
      !startTime ||
      !endTime ||
      startTime < turf.openTime ||
      endTime > turf.closeTime ||
      endTime <= startTime
    ) {
      const times = defaultTimes(turf);
      setStartTime(times.startTime);
      setEndTime(times.endTime);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors = {};
    const trimmedDate = date.trim();
    const trimmedStart = startTime.trim();
    const trimmedEnd = endTime.trim();
    const trimmedPrice = price.trim();

    if (!turfId) nextErrors.turfId = "Choose a turf.";
    if (!trimmedDate) nextErrors.date = "Choose a date.";
    else if (!isValidDateKey(trimmedDate)) {
      nextErrors.date = "Choose a valid date.";
    } else if (isPastDateKey(trimmedDate)) {
      nextErrors.date = "Choose today or a future date.";
    }

    const timeErrors = validateSlotTimes(trimmedStart, trimmedEnd);
    if (timeErrors.startTime) nextErrors.startTime = timeErrors.startTime;
    if (timeErrors.endTime) nextErrors.endTime = timeErrors.endTime;

    if (trimmedPrice) {
      if (!isValidPriceText(trimmedPrice)) {
        nextErrors.price = `Enter a price from ₹0 to ₹${MAX_SLOT_PRICE.toLocaleString("en-IN")}, or leave blank to use the turf default.`;
      }
    }

    setErrors(nextErrors);
    setFormError(null);
    setSuccessMessage(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      const slot = await createSlot({
        turfId,
        date: trimmedDate,
        startTime: trimmedStart,
        endTime: trimmedEnd,
        ...(trimmedPrice ? { price: Number(trimmedPrice) } : {}),
        status,
      });

      const createdAtLabel = `${slot.turf.name} · ${slot.startTime}–${slot.endTime}`;
      setSuccessMessage(
        `Slot created (${createdAtLabel}, ${formatPrice(slot.price)}). Add the next one or edit it in the list below.`,
      );
      setErrors({});
      onCreated(slot);

      // Keep the date and turf for quick sequential entry; move the window
      // forward by the same duration inside the turf's opening hours.
      const turf = turfs.find((item) => item.id === slot.turf.id);
      const minutes = Math.max(
        15,
        slotDurationMinutes(slot.startTime, slot.endTime),
      );
      const nextStart = slot.endTime;
      const nextEnd = addMinutes(nextStart, minutes);
      if (turf && nextEnd <= turf.closeTime) {
        setStartTime(nextStart);
        setEndTime(nextEnd);
      }
      setPrice("");
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }

      if (caught instanceof ApiError) {
        const mapped = mapApiFieldErrors(caught);
        setErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          setFormError(caught.message);
        }
        return;
      }

      setFormError(
        "Couldn't create this slot. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-pitch-300 uppercase">
            <PlusIcon className="size-4" />
            New slot
          </p>
          <p className="mt-1.5 text-sm text-mist-300">
            Slots must sit inside the turf&apos;s opening hours and can&apos;t
            overlap each other.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SelectField
          label="Turf"
          value={turfId}
          onChange={(event) => chooseTurf(event.target.value)}
          error={errors.turfId}
          hint={
            selectedTurf
              ? `Open ${formatTime(selectedTurf.openTime)} – ${formatTime(selectedTurf.closeTime)} · ${formatPrice(selectedTurf.pricePerHour)}/hr`
              : "Choose which venue this slot belongs to."
          }
        >
          {turfs.map((turf) => (
            <option key={turf.id} value={turf.id}>
              {turf.name}
            </option>
          ))}
        </SelectField>

        <FormField
          label="Date"
          type="date"
          value={date}
          min={todayDateKey()}
          onChange={(event) => {
            setDate(event.target.value);
            setErrors((current) => ({ ...current, date: undefined }));
          }}
          error={errors.date}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Start time"
            type="time"
            value={startTime}
            onChange={(event) => {
              setStartTime(event.target.value);
              setErrors((current) => ({
                ...current,
                startTime: undefined,
                endTime: undefined,
              }));
            }}
            error={errors.startTime}
          />
          <FormField
            label="End time"
            type="time"
            value={endTime}
            onChange={(event) => {
              setEndTime(event.target.value);
              setErrors((current) => ({
                ...current,
                endTime: undefined,
              }));
            }}
            error={errors.endTime}
          />
        </div>

        <FormField
          label="Price (INR, optional)"
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_SLOT_PRICE}
          step="any"
          value={price}
          placeholder={
            selectedTurf ? String(selectedTurf.pricePerHour) : "Turf hourly price"
          }
          onChange={(event) => {
            setPrice(event.target.value);
            setErrors((current) => ({ ...current, price: undefined }));
          }}
          error={errors.price}
          hint={
            selectedTurf
              ? `Leave blank to use the turf price of ${formatPrice(selectedTurf.pricePerHour)}.`
              : "Leave blank to use the turf's hourly price."
          }
        />

        <SelectField
          label="Initial status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as SlotEditableStatus);
            setErrors((current) => ({ ...current, status: undefined }));
          }}
          error={errors.status}
          hint="Blocked slots are hidden from players until you reopen them."
        >
          {SLOT_EDITABLE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </SelectField>
      </div>

      {formError ? (
        <div className="mt-5">
          <InlineError>{formError}</InlineError>
        </div>
      ) : null}

      {successMessage ? (
        <p
          role="status"
          className="mt-5 rounded-2xl border border-pitch-400/30 bg-pitch-400/10 px-4 py-3 text-sm text-pitch-100"
        >
          {successMessage}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className={PRIMARY_BUTTON}
        >
          {submitting ? (
            <>
              <LoaderIcon className="size-4 animate-spin" />
              Creating slot…
            </>
          ) : (
            <>
              <PlusIcon className="size-4" />
              Create slot
            </>
          )}
        </button>
        <p className="text-xs text-mist-400">
          {selectedTurf
            ? `Open ${formatTime(selectedTurf.openTime)} – ${formatTime(selectedTurf.closeTime)}`
            : "Pick a turf to see its opening hours."}
        </p>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Inline edit form
// ---------------------------------------------------------------------------

interface SlotEditFormProps {
  slot: Slot;
  /** Opening hours of the slot's turf, when known. */
  turf?: Turf;
  onSaved: (slot: Slot) => void;
  onCancel: () => void;
}

/**
 * Inline editor for an available or blocked slot. Booked slots never reach
 * this form — the manager renders them as locked instead.
 */
export function SlotEditForm({
  slot,
  turf,
  onSaved,
  onCancel,
}: SlotEditFormProps) {
  const { clearSession } = useAuth();

  const [date, setDate] = useState(slot.date);
  const [startTime, setStartTime] = useState(slot.startTime);
  const [endTime, setEndTime] = useState(slot.endTime);
  const [price, setPrice] = useState(String(slot.price));
  const [status, setStatus] = useState<SlotEditableStatus>(
    slot.status === "blocked" ? "blocked" : "available",
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const nextErrors: FieldErrors = {};
    const trimmedDate = date.trim();
    const trimmedStart = startTime.trim();
    const trimmedEnd = endTime.trim();
    const trimmedPrice = price.trim();

    if (!trimmedDate) nextErrors.date = "Choose a date.";
    else if (!isValidDateKey(trimmedDate)) {
      nextErrors.date = "Choose a valid date.";
    } else if (trimmedDate !== slot.date && isPastDateKey(trimmedDate)) {
      nextErrors.date = "Choose today or a future date.";
    }

    const timeErrors = validateSlotTimes(trimmedStart, trimmedEnd);
    if (timeErrors.startTime) nextErrors.startTime = timeErrors.startTime;
    if (timeErrors.endTime) nextErrors.endTime = timeErrors.endTime;

    if (!trimmedPrice) nextErrors.price = "Enter a price.";
    else if (!isValidPriceText(trimmedPrice)) {
      nextErrors.price = `Enter a price from ₹0 to ₹${MAX_SLOT_PRICE.toLocaleString("en-IN")}.`;
    }

    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);

    try {
      const payload: SlotUpdatePayload = {
        date: trimmedDate,
        startTime: trimmedStart,
        endTime: trimmedEnd,
        price: Number(trimmedPrice),
        status,
      };
      const updated = await updateSlot(slot.id, payload);
      onSaved(updated);
    } catch (caught) {
      if (isSessionEndingError(caught)) {
        clearSession();
        return;
      }

      if (caught instanceof ApiError) {
        const mapped = mapApiFieldErrors(caught);
        setErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          setFormError(caught.message);
        }
        return;
      }

      setFormError(
        "Couldn't save this slot. Please check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      aria-label={`Edit slot ${slot.startTime}–${slot.endTime}`}
      className="mt-5 rounded-2xl border border-pitch-400/25 bg-pitch-400/[0.04] p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <FormField
          label="Date"
          type="date"
          value={date}
          min={
            slot.date >= todayDateKey()
              ? todayDateKey()
              : undefined
          }
          onChange={(event) => {
            setDate(event.target.value);
            setErrors((current) => ({ ...current, date: undefined }));
          }}
          error={errors.date}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Start"
            type="time"
            value={startTime}
            onChange={(event) => {
              setStartTime(event.target.value);
              setErrors((current) => ({
                ...current,
                startTime: undefined,
                endTime: undefined,
              }));
            }}
            error={errors.startTime}
          />
          <FormField
            label="End"
            type="time"
            value={endTime}
            onChange={(event) => {
              setEndTime(event.target.value);
              setErrors((current) => ({
                ...current,
                endTime: undefined,
              }));
            }}
            error={errors.endTime}
          />
        </div>
        <FormField
          label="Price (INR)"
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_SLOT_PRICE}
          step="any"
          value={price}
          onChange={(event) => {
            setPrice(event.target.value);
            setErrors((current) => ({ ...current, price: undefined }));
          }}
          error={errors.price}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as SlotEditableStatus);
            setErrors((current) => ({ ...current, status: undefined }));
          }}
          error={errors.status}
        >
          {SLOT_EDITABLE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </SelectField>
      </div>

      {turf ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-mist-400">
          <CalendarCheckIcon className="size-3.5 shrink-0 text-pitch-400" />
          {turf.name} opens {formatTime(turf.openTime)} –{" "}
          {formatTime(turf.closeTime)}. Moving this slot into the past or
          overlapping another slot is rejected.
        </p>
      ) : null}

      {formError ? (
        <div className="mt-4">
          <InlineError>{formError}</InlineError>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>
          {saving ? (
            <>
              <LoaderIcon className="size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={SECONDARY_BUTTON}
        >
          <XIcon className="size-4" />
          Cancel
        </button>
      </div>
    </form>
  );
}
