import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCardLoading } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in — TurfBook",
  description:
    "Log in to your TurfBook account to open your player, owner or admin dashboard.",
};

export default function LoginPage() {
  return (
    // LoginForm reads `?next=` with useSearchParams, so it needs a Suspense
    // boundary to keep the rest of the page prerenderable.
    <Suspense fallback={<AuthCardLoading label="Loading login…" />}>
      <LoginForm />
    </Suspense>
  );
}
