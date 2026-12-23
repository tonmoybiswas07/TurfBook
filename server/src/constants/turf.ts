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
