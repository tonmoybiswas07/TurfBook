import {
  BOOKING_STATUS_META,
  SLOT_STATUS_META,
  type BookingStatus,
  type SlotStatus,
} from "@/lib/bookings";

interface BadgeProps<T extends string> {
  status: T;
  size?: "sm" | "md";
}

const SIZE_CLASSES = {
  sm: "px-2.5 py-0.5 text-[10px] tracking-[0.14em]",
  md: "px-3 py-1 text-[11px] tracking-[0.16em]",
} as const;

/** Coloured booking-status pill (Pending, Approved, Rejected…). */
export function BookingStatusBadge({
  status,
  size = "md",
}: BadgeProps<BookingStatus>) {
  const meta = BOOKING_STATUS_META[status];
  if (!meta) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-medium uppercase backdrop-blur ${SIZE_CLASSES[size]} ${meta.className}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${meta.dotClassName}`} />
      {meta.label}
    </span>
  );
}

/** Coloured slot-status pill (Available, Booked, Blocked). */
export function SlotStatusBadge({
  status,
  size = "md",
}: BadgeProps<SlotStatus>) {
  const meta = SLOT_STATUS_META[status];
  if (!meta) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-medium uppercase backdrop-blur ${SIZE_CLASSES[size]} ${meta.className}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${meta.dotClassName}`} />
      {meta.label}
    </span>
  );
}
