/** The three roles a TurfBook account can have. */
export const USER_ROLES = ["player", "owner", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Blocked users keep their account but cannot use authenticated endpoints. */
export const USER_STATUSES = ["active", "blocked"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
