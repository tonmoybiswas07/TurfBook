/** Shared client-side auth types and small routing helpers. */

export type UserRole = "player" | "owner" | "admin";
export type UserStatus = "active" | "blocked";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  player: "Player",
  owner: "Turf owner",
  admin: "Admin",
};

export const ROLE_DASHBOARDS: Record<UserRole, string> = {
  player: "/dashboard/player",
  owner: "/dashboard/owner",
  admin: "/dashboard/admin",
};

/** The dashboard route that belongs to a role. */
export function dashboardPath(role: UserRole): string {
  return ROLE_DASHBOARDS[role];
}

/**
 * Only allow relative paths on this site, for example "/dashboard/owner".
 * Blocks open redirects such as "https://evil.example" or "//evil.example".
 */
export function getSafeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  if (next.includes("\\") || next.includes("://")) return null;

  // Auth pages are not useful destinations after logging in (would loop).
  const pathname = next.split("?")[0];
  if (pathname === "/login" || pathname === "/register") return null;

  return next;
}

const ROLE_DASHBOARD_PATTERN = /^\/dashboard\/(player|owner|admin)(?:[/?#]|$)/;

/**
 * Decides where to send a user after a successful login/registration:
 * the intended page when it is safe and allowed for their role, otherwise
 * their own role-specific dashboard.
 */
export function getPostAuthPath(user: AuthUser, next?: string | null): string {
  const safeNext = getSafeNextPath(next);
  if (!safeNext) return dashboardPath(user.role);

  const match = ROLE_DASHBOARD_PATTERN.exec(safeNext);
  if (match && match[1] !== user.role) {
    // A player must not be sent to /dashboard/admin, for example.
    return dashboardPath(user.role);
  }

  return safeNext;
}

/** Builds "/login?next=..." or "/register?next=..." with a safe next path. */
export function authHref(
  pathname: "/login" | "/register",
  next?: string | null,
): string {
  const safeNext = getSafeNextPath(next);
  return safeNext ? `${pathname}?next=${encodeURIComponent(safeNext)}` : pathname;
}
