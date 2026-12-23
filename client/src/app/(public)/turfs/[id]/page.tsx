import type { Metadata } from "next";
import { Suspense } from "react";
import { TurfDetails } from "@/components/turfs/TurfDetails";
import { TurfDetailsSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Turf details — TurfBook",
  description:
    "View the address, sports, amenities, opening hours, hourly price and live slot availability of a TurfBook venue.",
};

async function TurfDetailsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const initialDate = typeof query.date === "string" ? query.date : undefined;
  return <TurfDetails id={id} initialDate={initialDate} />;
}

export default function TurfDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<TurfDetailsSkeleton />}>
      <TurfDetailsRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}
