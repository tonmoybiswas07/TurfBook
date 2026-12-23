import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";
import { TurfFormSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Add a turf — TurfBook admin dashboard",
  description: "Create a new turf listing on TurfBook.",
};

export default function NewAdminTurfPage() {
  return (
    <Suspense fallback={<TurfFormSkeleton />}>
      <RequireAuth allowedRole="admin">
        <TurfFormPage role="admin" mode="create" />
      </RequireAuth>
    </Suspense>
  );
}
