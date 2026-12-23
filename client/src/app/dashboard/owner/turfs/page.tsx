import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfManager } from "@/components/turfs/TurfManager";
import { TurfManagerSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Manage turfs — TurfBook owner dashboard",
  description: "Create, edit and publish your sports turfs on TurfBook.",
};

export default function OwnerTurfsPage() {
  return (
    <RequireAuth allowedRole="owner">
      <Suspense fallback={<TurfManagerSkeleton />}>
        <TurfManager role="owner" />
      </Suspense>
    </RequireAuth>
  );
}
