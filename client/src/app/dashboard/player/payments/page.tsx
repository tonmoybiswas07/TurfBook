import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { PaymentHistory } from "@/components/payments/PaymentHistory";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";

export const metadata: Metadata = {
  title: "Payment history — TurfBook player dashboard",
  description:
    "See every Stripe checkout you have started on TurfBook and whether Stripe confirmed it.",
};

export default function PlayerPaymentsPage() {
  return (
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="player">
        <PaymentHistory scope="mine" />
      </RequireAuth>
    </Suspense>
  );
}
