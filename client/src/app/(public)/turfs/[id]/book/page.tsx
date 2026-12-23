import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingConfirm } from "@/components/bookings/BookingConfirm";
import { BookingDetailsSkeleton } from "@/components/bookings/BookingStates";

export const metadata: Metadata = {
  title: "Confirm booking — TurfBook",
  description:
    "Review your chosen slot and send a booking request to the turf owner.",
};

async function BookingConfirmRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ slotId?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const slotId = typeof query.slotId === "string" ? query.slotId : "";
  return <BookingConfirm turfId={id} slotId={slotId} />;
}

export default function BookingConfirmPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ slotId?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
          <BookingDetailsSkeleton />
        </div>
      }
    >
      <RequireAuth allowedRole="player">
        <BookingConfirmRoute params={params} searchParams={searchParams} />
      </RequireAuth>
    </Suspense>
  );
}
