import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";
import { TurfFormSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Add a turf — TurfBook owner dashboard",
  description: "Publish a new sports turf in the TurfBook directory.",
};

export default function NewOwnerTurfPage() {
  return (
    <Suspense fallback={<TurfFormSkeleton />}>
      <RequireAuth allowedRole="owner">
        <TurfFormPage role="owner" mode="create" />
      </RequireAuth>
    </Suspense>
  );
}
