import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingDetailsPage } from "@/components/bookings/BookingDetailsPage";
import { BookingDetailsSkeleton } from "@/components/bookings/BookingStates";

export const metadata: Metadata = {
  title: "Booking details — TurfBook player dashboard",
  description:
    "View one of your TurfBook bookings, its slot and current status.",
};

async function PlayerBookingDetailsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const notice = typeof query.notice === "string" ? query.notice : undefined;
  return (
    <BookingDetailsPage role="player" bookingId={id} notice={notice} />
  );
}

export default function PlayerBookingDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<BookingDetailsSkeleton />}>
      <RequireAuth allowedRole="player">
        <PlayerBookingDetailsRoute
          params={params}
          searchParams={searchParams}
        />
      </RequireAuth>
    </Suspense>
  );
}
