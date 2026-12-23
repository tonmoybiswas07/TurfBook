"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { PageLoader } from "@/components/ui/PageLoader";
import { authHref, dashboardPath, type UserRole } from "@/lib/auth";

interface RequireAuthProps {
  children: ReactNode;
  /** When provided, only this role may see the children. */
  allowedRole?: UserRole;
  /** Fill the viewport while loading (used at the top level of a page). */
  fullScreen?: boolean;
}

/**
 * Client-side route guard.
 *
 * - Guests are sent to /login?next=<current path>, so after logging in they
 *   return to the page they wanted.
 * - Logged-in users who try to open another role's dashboard are sent to
 *   their own dashboard. (The API enforces the same rule server-side.)
 */
export function RequireAuth({
  children,
  allowedRole,
  fullScreen = false,
}: RequireAuthProps) {
  const { user, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isGuest = status === "unauthenticated";
  const isWrongRole =
    status === "authenticated" &&
    user !== null &&
    allowedRole !== undefined &&
    user.role !== allowedRole;

  useEffect(() => {
    if (isGuest) {
      // Keep the query string (for example ?slotId=... on the booking
      // confirmation page) so the user returns to the exact page after login.
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      router.replace(authHref("/login", `${pathname}${search}`));
      return;
    }

    if (isWrongRole && user) {
      router.replace(dashboardPath(user.role));
    }
  }, [isGuest, isWrongRole, user, pathname, router]);

  if (status === "loading") {
    return <PageLoader fullScreen={fullScreen} label="Checking your session…" />;
  }

  if (status === "unauthenticated" || !user) {
    return <PageLoader fullScreen={fullScreen} label="Redirecting to login…" />;
  }

  if (isWrongRole) {
    return <PageLoader fullScreen={fullScreen} label="Redirecting to your dashboard…" />;
  }

  return <>{children}</>;
}
