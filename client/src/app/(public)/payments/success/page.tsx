import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentResult } from "@/components/payments/PaymentResult";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Payment confirmed — TurfBook",
  description:
    "Stripe Checkout finished — TurfBook confirms your booking payment.",
};

/** Stripe redirects here after a successful Checkout (success_url). */
export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<PageLoader fullScreen label="Confirming your payment…" />}>
      <PaymentResult variant="success" />
    </Suspense>
  );
}
