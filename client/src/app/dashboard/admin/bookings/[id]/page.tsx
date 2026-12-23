import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingDetailsPage } from "@/components/bookings/BookingDetailsPage";
import { BookingDetailsSkeleton } from "@/components/bookings/BookingStates";

export const metadata: Metadata = {
  title: "Booking details — TurfBook admin dashboard",
  description:
    "Review any TurfBook booking and approve, reject, complete or cancel it.",
};

async function AdminBookingDetailsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BookingDetailsPage role="admin" bookingId={id} />;
}

export default function AdminBookingDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<BookingDetailsSkeleton />}>
      <RequireAuth allowedRole="admin">
        <AdminBookingDetailsRoute params={params} />
      </RequireAuth>
    </Suspense>
  );
}
