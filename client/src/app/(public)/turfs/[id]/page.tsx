import type { Metadata } from "next";
import { Suspense } from "react";
import { TurfDetails } from "@/components/turfs/TurfDetails";
import { TurfDetailsSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Turf details — TurfBook",
  description:
    "View the address, sports, amenities, opening hours and hourly price of a TurfBook venue.",
};

async function TurfDetailsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TurfDetails id={id} />;
}

export default function TurfDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<TurfDetailsSkeleton />}>
      <TurfDetailsRoute params={params} />
    </Suspense>
  );
}
