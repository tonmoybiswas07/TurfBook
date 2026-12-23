import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingDetailsPage } from "@/components/bookings/BookingDetailsPage";
import { BookingDetailsSkeleton } from "@/components/bookings/BookingStates";

export const metadata: Metadata = {
  title: "Booking request details — TurfBook owner dashboard",
  description:
    "Review one booking request for your turf and approve, reject or complete it.",
};

async function OwnerBookingDetailsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BookingDetailsPage role="owner" bookingId={id} />;
}

export default function OwnerBookingDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<BookingDetailsSkeleton />}>
      <RequireAuth allowedRole="owner">
        <OwnerBookingDetailsRoute params={params} />
      </RequireAuth>
    </Suspense>
  );
}
