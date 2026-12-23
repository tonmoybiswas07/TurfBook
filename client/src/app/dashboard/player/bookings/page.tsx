import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { MyBookings } from "@/components/bookings/MyBookings";

export const metadata: Metadata = {
  title: "My bookings — TurfBook player dashboard",
  description:
    "Track your TurfBook booking requests, view owner decisions and cancel eligible bookings.",
};

export default function PlayerBookingsPage() {
  return (
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="player">
        <MyBookings />
      </RequireAuth>
    </Suspense>
  );
}
