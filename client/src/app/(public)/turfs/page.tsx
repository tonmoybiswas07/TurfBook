import type { Metadata } from "next";
import { Suspense } from "react";
import { TurfBrowse } from "@/components/turfs/TurfBrowse";
import { TurfBrowseSkeleton } from "@/components/turfs/TurfStates";

export const metadata: Metadata = {
  title: "Browse turfs — TurfBook",
  description:
    "Search verified sports turfs by city, sport and hourly price on TurfBook.",
};

export default function TurfsPage() {
  return (
    <Suspense fallback={<TurfBrowseSkeleton />}>
      <TurfBrowse />
    </Suspense>
  );
}
