/**
 * Turf domain types, formatting helpers, URL/filter state and API calls.
 *
 * Keeping these in one place means the public listing, the owner/admin
 * management views and the create/edit form all speak the same language.
 */
import { ApiError, apiRequest } from "@/lib/api";

// ---------------------------------------------------------------------------
// Shared constants (mirror server/src/constants/turf.ts and the Zod limits)
// ---------------------------------------------------------------------------

export const SPORTS = [
  "football",
  "cricket",
  "badminton",
  "tennis",
  "basketball",
  "pickleball",
  "volleyball",
] as const;
export type Sport = (typeof SPORTS)[number];

export const SPORT_LABELS: Record<Sport, string> = {
  football: "Football",
  cricket: "Cricket",
  badminton: "Badminton",
  tennis: "Tennis",
  basketball: "Basketball",
  pickleball: "Pickleball",
  volleyball: "Volleyball",
};

export const TURF_SORT_OPTIONS = [
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
] as const;
export type TurfSort = (typeof TURF_SORT_OPTIONS)[number];

export const TURF_SORT_LABELS: Record<TurfSort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  name_asc: "Name: A to Z",
  name_desc: "Name: Z to A",
};

export const TURF_STATUS_FILTERS = ["all", "active", "inactive"] as const;
export type TurfStatusFilter = (typeof TURF_STATUS_FILTERS)[number];

export const TURF_STATUS_LABELS: Record<TurfStatusFilter, string> = {
  all: "All statuses",
  active: "Active — public",
  inactive: "Hidden — private",
};

export const DEFAULT_TURF_SORT: TurfSort = "newest";
export const DEFAULT_TURF_STATUS: TurfStatusFilter = "all";
export const TURF_PAGE_SIZE = 12;

// Validation limits — these match `server/src/modules/turfs/turf.validation.ts`.
export const MIN_TURF_NAME_LENGTH = 2;
export const MAX_TURF_NAME_LENGTH = 120;
export const MAX_TURF_DESCRIPTION_LENGTH = 1000;
export const MAX_ADDRESS_LINE_LENGTH = 200;
export const MAX_CITY_LENGTH = 80;
export const MAX_STATE_LENGTH = 80;
export const MAX_PINCODE_LENGTH = 12;
export const MAX_TURF_PRICE = 1_000_000;
export const MAX_TURF_AMENITIES = 30;
export const MAX_TURF_AMENITY_LENGTH = 50;
export const MAX_TURF_IMAGES = 10;
export const MAX_TURF_IMAGE_URL_LENGTH = 500;
export const TURF_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const TURF_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

// ---------------------------------------------------------------------------
// API shapes
// ---------------------------------------------------------------------------

export interface TurfOwner {
  id: string;
  name: string;
}

export interface TurfAddress {
  line: string;
  city: string;
  state?: string;
  pincode?: string;
}

export interface Turf {
  id: string;
  owner: TurfOwner;
  name: string;
  description: string;
  address: TurfAddress;
  sports: Sport[];
  pricePerHour: number;
  openTime: string;
  closeTime: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TurfPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface TurfListData {
  turfs: Turf[];
  pagination: TurfPagination;
}

/** The exact body accepted by POST /api/turfs and PATCH /api/turfs/:id. */
export interface TurfPayload {
  name: string;
  description: string;
  address: TurfAddress;
  sports: Sport[];
  pricePerHour: number;
  openTime: string;
  closeTime: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
}

// ---------------------------------------------------------------------------
// Small type guards
// ---------------------------------------------------------------------------

export function isSport(value: unknown): value is Sport {
  return typeof value === "string" && (SPORTS as readonly string[]).includes(value);
}

export function isTurfSort(value: unknown): value is TurfSort {
  return (
    typeof value === "string" &&
    (TURF_SORT_OPTIONS as readonly string[]).includes(value)
  );
}

export function isTurfStatusFilter(value: unknown): value is TurfStatusFilter {
  return (
    typeof value === "string" &&
    (TURF_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

export function isValidTurfId(value: string | null | undefined): boolean {
  return typeof value === "string" && TURF_ID_PATTERN.test(value);
}

/** Accepts whole numbers or decimals from 0 to MAX_TURF_PRICE (as text). */
export function isValidPriceText(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return false;
  const number = Number(trimmed);
  return Number.isFinite(number) && number >= 0 && number <= MAX_TURF_PRICE;
}

// ---------------------------------------------------------------------------
// Display formatters
// ---------------------------------------------------------------------------

const priceNumberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

/** ₹1,200 — Indian rupee formatting with no trailing ".00". */
export function formatPrice(pricePerHour: number): string {
  const safe = Number.isFinite(pricePerHour) ? pricePerHour : 0;
  return `₹${priceNumberFormatter.format(safe)}`;
}

/** "06:00" -> "6:00 AM" (safe for malformed values). */
export function formatTime(time: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return time;

  const hours = Number(match[1]);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

/** "06:00", "23:00" -> "6:00 AM – 11:00 PM". */
export function formatTimeRange(openTime: string, closeTime: string): string {
  return `${formatTime(openTime)} – ${formatTime(closeTime)}`;
}

/** ISO date string -> "23 Dec 2026" (or "—" when invalid). */
export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** "12 Stadium Road, Pune, Maharashtra 411001". */
export function formatAddress(address: TurfAddress): string {
  const region = address.state ? `, ${address.state}` : "";
  const pin = address.pincode ? ` ${address.pincode}` : "";
  return `${address.line}, ${address.city}${region}${pin}`;
}

export function sportLabel(sport: Sport): string {
  return SPORT_LABELS[sport] ?? sport;
}

// ---------------------------------------------------------------------------
// Filter / URL state (shared by the public listing and management views)
// ---------------------------------------------------------------------------

export interface TurfFiltersState {
  search: string;
  location: string;
  /** Empty string means "all sports". */
  sport: "" | Sport;
  minPrice: string;
  maxPrice: string;
  /** Empty string means "any date"; otherwise YYYY-MM-DD with free slots. */
  availableOn: string;
  sort: TurfSort;
  page: number;
  status: TurfStatusFilter;
}

export function createDefaultFilters(): TurfFiltersState {
  return {
    search: "",
    location: "",
    sport: "",
    minPrice: "",
    maxPrice: "",
    availableOn: "",
    sort: DEFAULT_TURF_SORT,
    page: 1,
    status: DEFAULT_TURF_STATUS,
  };
}

/** True for a real calendar day in YYYY-MM-DD form (UTC round-trip check). */
function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Reads the URL query string into valid filter values, ignoring junk. */
export function parseTurfFilters(
  params: URLSearchParams,
  options: { includeStatus?: boolean } = {},
): TurfFiltersState {
  const search = (params.get("search") ?? "").trim().slice(0, 100);
  const location = (params.get("location") ?? "").trim().slice(0, 80);
  const sportParam = params.get("sport");
  const sport = isSport(sportParam) ? sportParam : "";

  const readPrice = (key: "minPrice" | "maxPrice"): string => {
    const raw = (params.get(key) ?? "").trim();
    return isValidPriceText(raw) ? raw : "";
  };

  const availableOnRaw = (params.get("availableOn") ?? "").trim();
  const availableOn = isValidDateKey(availableOnRaw) ? availableOnRaw : "";

  const sortParam = params.get("sort");
  const sort = isTurfSort(sortParam) ? sortParam : DEFAULT_TURF_SORT;

  const statusParam = params.get("status");
  const status =
    options.includeStatus && isTurfStatusFilter(statusParam)
      ? statusParam
      : DEFAULT_TURF_STATUS;

  const pageRaw = params.get("page");
  const pageNumber = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 1;
  const page = Math.min(Math.max(pageNumber, 1), 100_000);

  return {
    search,
    location,
    sport,
    minPrice: readPrice("minPrice"),
    maxPrice: readPrice("maxPrice"),
    availableOn,
    sort,
    page,
    status,
  };
}

/**
 * Converts filter state into clean URL/API query params. Defaults are left
 * out so links stay short (`?sport=football`, not every default value).
 */
export function filtersToSearchParams(
  filters: TurfFiltersState,
  includeStatus = false,
): URLSearchParams {
  const params = new URLSearchParams();
  const search = filters.search.trim();
  const location = filters.location.trim();
  const minPrice = filters.minPrice.trim();
  const maxPrice = filters.maxPrice.trim();

  if (search) params.set("search", search);
  if (location) params.set("location", location);
  if (filters.sport) params.set("sport", filters.sport);
  if (minPrice) params.set("minPrice", minPrice);
  if (maxPrice) params.set("maxPrice", maxPrice);
  if (filters.availableOn) params.set("availableOn", filters.availableOn);
  if (filters.sort !== DEFAULT_TURF_SORT) params.set("sort", filters.sort);
  if (includeStatus && filters.status !== DEFAULT_TURF_STATUS) {
    params.set("status", filters.status);
  }
  if (filters.page > 1) params.set("page", String(filters.page));

  return params;
}

/** `pathname` plus the non-default filter params, e.g. `/turfs?sport=cricket`. */
export function filtersToHref(
  pathname: string,
  filters: TurfFiltersState,
  includeStatus = false,
): string {
  const query = filtersToSearchParams(filters, includeStatus).toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** The query string sent to the API (same clean rules as the browser URL). */
export function filtersToApiQueryString(
  filters: TurfFiltersState,
  includeStatus = false,
): string {
  return filtersToSearchParams(filters, includeStatus).toString();
}

/** How many narrowing filters are set (sort, page and status are excluded). */
export function countActiveFilters(filters: TurfFiltersState): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  if (filters.location.trim()) count += 1;
  if (filters.sport) count += 1;
  if (filters.minPrice.trim()) count += 1;
  if (filters.maxPrice.trim()) count += 1;
  if (filters.availableOn) count += 1;
  return count;
}

/** True when every field is at its default (used to disable "Reset"). */
export function isDefaultFilters(
  filters: TurfFiltersState,
  includeStatus = false,
): boolean {
  return (
    countActiveFilters(filters) === 0 &&
    filters.sort === DEFAULT_TURF_SORT &&
    filters.page === 1 &&
    (!includeStatus || filters.status === DEFAULT_TURF_STATUS)
  );
}

/** Client-side check for the price filter pair before updating the URL. */
export function validateFilterPrices(
  minPrice: string,
  maxPrice: string,
): { minPrice?: string; maxPrice?: string } {
  const errors: { minPrice?: string; maxPrice?: string } = {};
  const min = minPrice.trim();
  const max = maxPrice.trim();

  if (min && !isValidPriceText(min)) {
    errors.minPrice = "Enter a price between 0 and 1,000,000.";
  }
  if (max && !isValidPriceText(max)) {
    errors.maxPrice = "Enter a price between 0 and 1,000,000.";
  }
  if (!errors.minPrice && !errors.maxPrice && min && max) {
    if (Number(min) > Number(max)) {
      errors.maxPrice = "Max price must be greater than or equal to min price.";
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

function withQuery(path: string, query: string): string {
  return query ? `${path}?${query}` : path;
}

/** GET /api/turfs — active turfs with search, filters and pagination. */
export function getPublicTurfs(
  filters: TurfFiltersState,
  signal?: AbortSignal,
): Promise<TurfListData> {
  const query = filtersToApiQueryString(filters);
  return apiRequest<TurfListData>(withQuery("/api/turfs", query), { signal });
}

/** GET /api/turfs/:id — public details of one active turf. */
export async function getPublicTurf(
  id: string,
  signal?: AbortSignal,
): Promise<Turf> {
  const data = await apiRequest<{ turf: Turf }>(
    `/api/turfs/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.turf;
}

/** GET /api/turfs/manage — the owner's own turfs (or every turf for admins). */
export function getManagedTurfs(
  filters: TurfFiltersState,
  signal?: AbortSignal,
): Promise<TurfListData> {
  const query = filtersToApiQueryString(filters, true);
  return apiRequest<TurfListData>(withQuery("/api/turfs/manage", query), {
    signal,
  });
}

/** GET /api/turfs/manage/:id — read one manageable turf for editing. */
export async function getManagedTurf(
  id: string,
  signal?: AbortSignal,
): Promise<Turf> {
  const data = await apiRequest<{ turf: Turf }>(
    `/api/turfs/manage/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.turf;
}

/** POST /api/turfs — creates a turf owned by the signed-in user. */
export async function createTurf(payload: TurfPayload): Promise<Turf> {
  const data = await apiRequest<{ turf: Turf }>("/api/turfs", {
    method: "POST",
    body: payload,
  });
  return data.turf;
}

/** PATCH /api/turfs/:id — updates a manageable turf. */
export async function updateTurf(
  id: string,
  payload: TurfPayload,
): Promise<Turf> {
  const data = await apiRequest<{ turf: Turf }>(
    `/api/turfs/${encodeURIComponent(id)}`,
    { method: "PATCH", body: payload },
  );
  return data.turf;
}

/** DELETE /api/turfs/:id — permanently removes a manageable turf. */
export async function deleteTurf(id: string): Promise<void> {
  await apiRequest<null>(`/api/turfs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/**
 * True when an API error means the local session should be cleared:
 * 401 (expired/deleted session) or 403 from the blocked-account check.
 */
export function isSessionEndingError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.status === 401 || (error.status === 403 && /blocked/i.test(error.message));
}
