import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";
import { TurfFormSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Edit turf — TurfBook admin dashboard",
  description: "Update any turf's details, pricing, hours and visibility.",
};

async function EditAdminTurfRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TurfFormPage role="admin" mode="edit" turfId={id} />;
}

export default function EditAdminTurfPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<TurfFormSkeleton />}>
      <RequireAuth allowedRole="admin">
        <EditAdminTurfRoute params={params} />
      </RequireAuth>
    </Suspense>
  );
}
