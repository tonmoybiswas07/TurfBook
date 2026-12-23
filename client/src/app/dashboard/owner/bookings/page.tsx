import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { BookingManager } from "@/components/bookings/BookingManager";

export const metadata: Metadata = {
  title: "Booking requests — TurfBook owner dashboard",
  description:
    "Review incoming booking requests for your turfs and approve or reject pending slots.",
};

export default function OwnerBookingsPage() {
  return (
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="owner">
        <BookingManager role="owner" />
      </RequireAuth>
    </Suspense>
  );
}
