import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfManager } from "@/components/turfs/TurfManager";
import { TurfManagerSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Manage all turfs — TurfBook admin dashboard",
  description: "Review, edit, hide or remove every turf listed on TurfBook.",
};

export default function AdminTurfsPage() {
  return (
    <Suspense fallback={<TurfManagerSkeleton />}>
      <RequireAuth allowedRole="admin">
        <TurfManager role="admin" />
      </RequireAuth>
    </Suspense>
  );
}
