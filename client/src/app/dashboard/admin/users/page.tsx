import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BookingListSkeleton } from "@/components/bookings/BookingStates";
import { UserManager } from "@/components/users/UserManager";

export const metadata: Metadata = {
  title: "Manage users — TurfBook admin dashboard",
  description:
    "Search every TurfBook account, filter by role and status, change roles and block or unblock users.",
};

export default function AdminUsersPage() {
  return (
    // UserManager reads the URL (useSearchParams), so it streams behind
    // a Suspense boundary like the other filterable dashboard lists.
    <Suspense fallback={<BookingListSkeleton count={3} />}>
      <RequireAuth allowedRole="admin">
        <UserManager />
      </RequireAuth>
    </Suspense>
  );
}
