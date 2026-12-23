import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardLoading } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Create account — TurfBook",
  description:
    "Create your free TurfBook player account with email or Google to start booking turfs.",
};

export default function RegisterPage() {
  return (
    // RegisterForm reads `?next=` with useSearchParams, so it needs a Suspense
    // boundary to keep the rest of the page prerenderable.
    <Suspense fallback={<AuthCardLoading label="Loading sign up…" />}>
      <RegisterForm />
    </Suspense>
  );
}
