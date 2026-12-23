import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SlotManagerSkeleton } from "@/components/bookings/BookingStates";
import { SlotManager } from "@/components/slots/SlotManager";

export const metadata: Metadata = {
  title: "Manage all slots — TurfBook admin dashboard",
  description:
    "Create, edit, block and remove hourly booking slots across every TurfBook venue.",
};

export default function AdminSlotsPage() {
  return (
    <Suspense fallback={<SlotManagerSkeleton />}>
      <RequireAuth allowedRole="admin">
        <SlotManager role="admin" />
      </RequireAuth>
    </Suspense>
  );
}
