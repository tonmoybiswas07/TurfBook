"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { PageLoader } from "@/components/ui/PageLoader";
import { dashboardPath } from "@/lib/auth";

/**
 * /dashboard has no content of its own: it forwards each signed-in user to
 * their role-specific dashboard. DashboardShell already redirects guests.
 */
export default function DashboardIndexPage() {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(dashboardPath(user.role));
    }
  }, [status, user, router]);

  return <PageLoader label="Taking you to your dashboard…" />;
}
