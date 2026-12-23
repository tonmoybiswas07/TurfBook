import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { BookingManager } from "@/components/bookings/BookingManager";

export const metadata: Metadata = {
  title: "All bookings — TurfBook admin dashboard",
  description:
    "View every booking across TurfBook, filter by status or turf and manage the booking lifecycle.",
};

export default function AdminBookingsPage() {
  return (
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="admin">
        <BookingManager role="admin" />
      </RequireAuth>
    </Suspense>
  );
}
