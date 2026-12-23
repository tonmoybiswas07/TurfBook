/** Sports that a turf can host. */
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

/** Sorting options accepted by the turf list endpoints. */
export const TURF_SORT_OPTIONS = [
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
] as const;
export type TurfSort = (typeof TURF_SORT_OPTIONS)[number];

/** Status filter for the private management list. Public lists only show active turfs. */
export const TURF_STATUS_FILTERS = ["all", "active", "inactive"] as const;
export type TurfStatusFilter = (typeof TURF_STATUS_FILTERS)[number];
