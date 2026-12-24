/**
 * Admin user-management types, URL filters and API calls (Stage 6).
 *
 * Mirrors the backend contract:
 *   - only admins can call these endpoints (the server checks the role);
 *   - the list is searched, filtered and paginated on the server;
 *   - role and status changes send only the new value — the server owns the
 *     rules (no self-block, no self role change, no unknown fields).
 */
import { apiRequest } from "@/lib/api";
import type { UserRole, UserStatus } from "@/lib/auth";
import type { TurfPagination } from "@/lib/turfs";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const USER_ROLES = ["player", "owner", "admin"] as const;
export const USER_ROLE_FILTERS = ["all", ...USER_ROLES] as const;
export type UserRoleFilter = (typeof USER_ROLE_FILTERS)[number];

export const USER_STATUSES = ["active", "blocked"] as const;
export const USER_STATUS_FILTERS = ["all", ...USER_STATUSES] as const;
export type UserStatusFilter = (typeof USER_STATUS_FILTERS)[number];

export const DEFAULT_USER_PAGE_SIZE = 10;

// ---------------------------------------------------------------------------
// API shapes
// ---------------------------------------------------------------------------

/** The safe account shape the API ever exposes (never any secrets). */
export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
}

/** One account plus the cheap counters shown in the detail panel. */
export interface ManagedUserDetail extends ManagedUser {
  bookingCount: number;
  turfCount: number;
}

export interface UserSummary {
  total: number;
  players: number;
  owners: number;
  admins: number;
  active: number;
  blocked: number;
}

export interface UserListData {
  users: ManagedUser[];
  pagination: TurfPagination;
  summary: UserSummary;
}

// ---------------------------------------------------------------------------
// URL filters (shared with the /dashboard/admin/users page)
// ---------------------------------------------------------------------------

export interface UserFiltersState {
  search: string;
  role: UserRoleFilter;
  status: UserStatusFilter;
  page: number;
}

export function createUserFilters(): UserFiltersState {
  return { search: "", role: "all", status: "all", page: 1 };
}

export function isUserRoleFilter(value: unknown): value is UserRoleFilter {
  return (
    typeof value === "string" &&
    (USER_ROLE_FILTERS as readonly string[]).includes(value)
  );
}

export function isUserStatusFilter(
  value: unknown,
): value is UserStatusFilter {
  return (
    typeof value === "string" &&
    (USER_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

export function parseUserFilters(params: URLSearchParams): UserFiltersState {
  const roleParam = params.get("role");
  const statusParam = params.get("status");
  const search = (params.get("search") ?? "").slice(0, 100);

  const pageRaw = params.get("page");
  const pageNumber = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 1;

  return {
    search,
    role: isUserRoleFilter(roleParam) ? roleParam : "all",
    status: isUserStatusFilter(statusParam) ? statusParam : "all",
    page: Math.min(Math.max(pageNumber, 1), 100_000),
  };
}

export function userFiltersToHref(
  pathname: string,
  filters: UserFiltersState,
): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.role !== "all") params.set("role", filters.role);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function isDefaultUserFilters(filters: UserFiltersState): boolean {
  return (
    filters.search.trim() === "" &&
    filters.role === "all" &&
    filters.status === "all" &&
    filters.page === 1
  );
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

/** GET /api/users/manage — server-side search, filters and pagination. */
export function getUsers(
  filters: UserFiltersState,
  signal?: AbortSignal,
): Promise<UserListData> {
  const query = new URLSearchParams();
  if (filters.search.trim()) query.set("search", filters.search.trim());
  if (filters.role !== "all") query.set("role", filters.role);
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.page > 1) query.set("page", String(filters.page));

  const suffix = query.toString();
  return apiRequest<UserListData>(
    `/api/users/manage${suffix ? `?${suffix}` : ""}`,
    { signal },
  );
}

/** GET /api/users/manage/:id — one account's safe profile and counters. */
export async function getUser(
  id: string,
  signal?: AbortSignal,
): Promise<ManagedUserDetail> {
  const data = await apiRequest<{ user: ManagedUserDetail }>(
    `/api/users/manage/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.user;
}

/** PATCH /api/users/manage/:id/role — change a user's role (admin only). */
export async function updateUserRole(
  id: string,
  role: UserRole,
): Promise<ManagedUser> {
  const data = await apiRequest<{ user: ManagedUser }>(
    `/api/users/manage/${encodeURIComponent(id)}/role`,
    { method: "PATCH", body: { role } },
  );
  return data.user;
}

/** PATCH /api/users/manage/:id/status — block or unblock an account. */
export async function updateUserStatus(
  id: string,
  status: UserStatus,
): Promise<ManagedUser> {
  const data = await apiRequest<{ user: ManagedUser }>(
    `/api/users/manage/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: { status } },
  );
  return data.user;
}
