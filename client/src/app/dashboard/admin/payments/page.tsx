import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { PaymentHistory } from "@/components/payments/PaymentHistory";

export const metadata: Metadata = {
  title: "All payments — TurfBook admin dashboard",
  description:
    "Review every payment record on TurfBook: player, booking, amount and Stripe status.",
};

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="admin">
        <PaymentHistory scope="all" />
      </RequireAuth>
    </Suspense>
  );
}
