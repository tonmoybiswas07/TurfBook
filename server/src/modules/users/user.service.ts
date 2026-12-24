import { type QueryFilter } from "mongoose";
import type { UserRole, UserStatus } from "../../constants/user.js";
import { Booking } from "../../models/Booking.js";
import { Turf } from "../../models/Turf.js";
import { User, type IUser, type UserDocument } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { toPublicUser, type PublicUser } from "../../utils/publicUser.js";
import type { UserListQuery } from "./user.validation.js";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export interface UserPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface UserSummary {
  total: number;
  players: number;
  owners: number;
  admins: number;
  active: number;
  blocked: number;
}

export interface UserListResult {
  users: PublicUser[];
  pagination: UserPagination;
  summary: UserSummary;
}

/** One user plus a couple of cheap counters for the detail panel. */
export interface ManagedUserDetail extends PublicUser {
  /** Bookings this account has made (always 0 for owners/admins). */
  bookingCount: number;
  /** Turfs this account owns (always 0 for players). */
  turfCount: number;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Escapes regex characters so user search text is matched literally. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Search matches the name or the email, case-insensitively. */
function buildSearchFilter(query: UserListQuery): QueryFilter<IUser> {
  const filter: QueryFilter<IUser> = {};

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  return filter;
}

function buildPagination(
  page: number,
  limit: number,
  total: number,
): UserPagination {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Every administrative change is written to the server log with the acting
 * admin, so role and block/unblock actions can be audited later.
 */
function logAdminAction(actor: PublicUser, action: string): void {
  console.info(`[admin] ${new Date().toISOString()} ${actor.email} ${action}`);
}

/** Loads a user by id or throws the standard 404. */
async function findUserOrThrow(id: string): Promise<UserDocument> {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, "User not found.");
  return user;
}

// ---------------------------------------------------------------------------
// Admin list (search, filters, pagination)
// ---------------------------------------------------------------------------

export async function listUsers(query: UserListQuery): Promise<UserListResult> {
  const searchFilter = buildSearchFilter(query);

  // The page honours every filter; the summary chips only honour the search,
  // so each chip shows how many rows it would switch to.
  const listFilter: QueryFilter<IUser> = { ...searchFilter };
  if (query.role !== "all") listFilter.role = query.role as UserRole;
  if (query.status !== "all") listFilter.status = query.status as UserStatus;

  const skip = (query.page - 1) * query.limit;

  const [users, total, roleRows, statusRows] = await Promise.all([
    User.find(listFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit),
    User.countDocuments(listFilter),
    User.aggregate<{ _id: UserRole; count: number }>([
      { $match: searchFilter },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]),
    User.aggregate<{ _id: UserStatus; count: number }>([
      { $match: searchFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const countOf = (
    rows: { _id: string; count: number }[],
    key: string,
  ): number => rows.find((row) => row._id === key)?.count ?? 0;

  return {
    users: users.map(toPublicUser),
    pagination: buildPagination(query.page, query.limit, total),
    summary: {
      total: roleRows.reduce((sum, row) => sum + row.count, 0),
      players: countOf(roleRows, "player"),
      owners: countOf(roleRows, "owner"),
      admins: countOf(roleRows, "admin"),
      active: countOf(statusRows, "active"),
      blocked: countOf(statusRows, "blocked"),
    },
  };
}

// ---------------------------------------------------------------------------
// Admin detail
// ---------------------------------------------------------------------------

export async function getUserDetails(id: string): Promise<ManagedUserDetail> {
  const user = await findUserOrThrow(id);

  const [bookingCount, turfCount] = await Promise.all([
    Booking.countDocuments({ user: user._id }),
    Turf.countDocuments({ owner: user._id }),
  ]);

  return {
    ...toPublicUser(user),
    bookingCount,
    turfCount,
  };
}

// ---------------------------------------------------------------------------
// Admin role change and block/unblock
// ---------------------------------------------------------------------------

/**
 * PATCH /api/users/manage/:id/role.
 *
 * Safety rules:
 *   - only an admin reaches this function (the route checks the role);
 *   - an admin can never change their own role, so a session can never
 *     silently demote (or escalate) the person using it;
 *   - the new role comes from a validated enum, never from free text.
 */
export async function changeUserRole(
  id: string,
  role: UserRole,
  actor: PublicUser,
): Promise<PublicUser> {
  const user = await findUserOrThrow(id);

  if (user._id.toString() === actor.id) {
    throw new AppError(409, "You cannot change your own role.");
  }
  if (user.role === role) {
    throw new AppError(409, `This account already has the "${role}" role.`);
  }

  const previousRole = user.role;
  user.role = role;
  await user.save();

  logAdminAction(
    actor,
    `changed role of ${user.email} from ${previousRole} to ${role}`,
  );

  return toPublicUser(user);
}

/**
 * PATCH /api/users/manage/:id/status — block or unblock an account.
 *
 * An admin can never block their own account (that would lock the platform
 * administration out). Blocking takes effect on the target's next request,
 * because every route re-reads the status from MongoDB.
 */
export async function changeUserStatus(
  id: string,
  status: UserStatus,
  actor: PublicUser,
): Promise<PublicUser> {
  const user = await findUserOrThrow(id);

  if (status === "blocked" && user._id.toString() === actor.id) {
    throw new AppError(409, "You cannot block your own admin account.");
  }
  if (user.status === status) {
    throw new AppError(409, `This account is already ${status}.`);
  }

  const previousStatus = user.status;
  user.status = status;
  await user.save();

  logAdminAction(
    actor,
    `${status === "blocked" ? "blocked" : "unblocked"} ${user.email} (was ${previousStatus})`,
  );

  return toPublicUser(user);
}
