import { PAYMENT_STATUS_META, type PaymentStatus } from "@/lib/payments";

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  size?: "sm" | "md";
}

const SIZE_CLASSES = {
  sm: "px-2.5 py-0.5 text-[10px] tracking-[0.14em]",
  md: "px-3 py-1 text-[11px] tracking-[0.16em]",
} as const;

/** Coloured payment-status pill (Pending, Paid, Failed, Refunded). */
export function PaymentStatusBadge({
  status,
  size = "md",
}: PaymentStatusBadgeProps) {
  const meta = PAYMENT_STATUS_META[status];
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
