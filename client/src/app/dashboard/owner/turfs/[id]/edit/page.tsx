import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";
import { TurfFormSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Edit turf — TurfBook owner dashboard",
  description:
    "Update your turf's details, pricing, opening hours and visibility.",
};

async function EditOwnerTurfRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TurfFormPage role="owner" mode="edit" turfId={id} />;
}

export default function EditOwnerTurfPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <RequireAuth allowedRole="owner">
      <Suspense fallback={<TurfFormSkeleton />}>
        <EditOwnerTurfRoute params={params} />
      </Suspense>
    </RequireAuth>
  );
}
