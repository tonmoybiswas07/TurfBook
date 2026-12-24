import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentResult } from "@/components/payments/PaymentResult";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Checkout cancelled — TurfBook",
  description:
    "You left Stripe Checkout. No payment was taken for this booking.",
};

/** Stripe redirects here when the player backs out of Checkout (cancel_url). */
export default function PaymentCancelledPage() {
  return (
    <Suspense fallback={<PageLoader fullScreen label="Loading…" />}>
      <PaymentResult variant="cancelled" />
    </Suspense>
  );
}
