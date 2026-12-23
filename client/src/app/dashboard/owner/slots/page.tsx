import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SlotManagerSkeleton } from "@/components/bookings/BookingStates";
import { SlotManager } from "@/components/slots/SlotManager";

export const metadata: Metadata = {
  title: "Manage slots — TurfBook owner dashboard",
  description:
    "Create, edit, block and remove hourly booking slots for your turfs.",
};

export default function OwnerSlotsPage() {
  return (
    <Suspense fallback={<SlotManagerSkeleton />}>
      <RequireAuth allowedRole="owner">
        <SlotManager role="owner" />
      </RequireAuth>
    </Suspense>
  );
}
