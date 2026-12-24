import { Types, type QueryFilter } from "mongoose";
import type {
  TurfSort,
  TurfStatusFilter,
} from "../../constants/turf.js";
import { Slot } from "../../models/Slot.js";
import { Turf, type ITurf, type TurfDocument } from "../../models/Turf.js";
import { AppError } from "../../utils/AppError.js";
import { isPastDateOnly, parseDateOnly } from "../../utils/bookingTime.js";
import {
  getTurfOwnerId,
  toPublicTurf,
  type PublicTurf,
} from "../../utils/publicTurf.js";
import type { PublicUser } from "../../utils/publicUser.js";
import type {
  CreateTurfInput,
  ManageTurfListQuery,
  PublicTurfListQuery,
  UpdateTurfInput,
} from "./turf.validation.js";

/** Shape returned by both public and management turf list endpoints. */
export interface TurfListResult {
  turfs: PublicTurf[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

interface ListQuery extends Omit<PublicTurfListQuery, "page" | "limit"> {
  page: number;
  limit: number;
}

interface ListScope {
  /** Public browsing only ever shows active turfs. */
  publicOnly: boolean;
  /** Set for owners so they only see their own turfs; omitted for admins. */
  ownerId?: string;
  status?: TurfStatusFilter;
}

const SORT_MAP: Record<TurfSort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { pricePerHour: 1, createdAt: -1, _id: -1 },
  price_desc: { pricePerHour: -1, createdAt: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
  name_desc: { name: -1, _id: -1 },
};

/** Escapes regex characters so user search text is matched literally. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Only owners and admins may use management endpoints (defence in depth). */
function assertCanManageTurfs(user: PublicUser): void {
  if (user.role !== "owner" && user.role !== "admin") {
    throw new AppError(
      403,
      "You do not have permission to manage turf listings.",
    );
  }
}

/** Admins manage every turf; owners only their own. */
function assertCanManageTurf(turf: TurfDocument, user: PublicUser): void {
  if (user.role === "admin") return;

  if (user.role === "owner" && getTurfOwnerId(turf) === user.id) return;

  throw new AppError(
    403,
    "You do not have permission to manage this turf.",
  );
}

/** Builds the MongoDB filter shared by public and management lists. */
function buildListFilter(
  query: ListQuery,
  scope: ListScope,
): QueryFilter<ITurf> {
  const filter: QueryFilter<ITurf> = {};

  // Active-turf rules always win for public browsing.
  if (scope.publicOnly) {
    filter.isActive = true;
  } else if (scope.status === "active") {
    filter.isActive = true;
  } else if (scope.status === "inactive") {
    filter.isActive = false;
  }

  if (scope.ownerId) {
    filter.owner = new Types.ObjectId(scope.ownerId);
  }

  if (query.sport) {
    filter.sports = query.sport;
  }

  if (query.location) {
    // Case-insensitive exact city match: "pune" finds "Pune".
    filter["address.city"] = new RegExp(`^${escapeRegex(query.location)}$`, "i");
  }

  if (query.search) {
    // Search text is escaped, so characters like "." or "(" are literal.
    const searchPattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [
      { name: searchPattern },
      { description: searchPattern },
      { "address.line": searchPattern },
      { "address.city": searchPattern },
      { "address.state": searchPattern },
      { amenities: searchPattern },
    ];
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceFilter: { $gte?: number; $lte?: number } = {};
    if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
    filter.pricePerHour = priceFilter;
  }

  return filter;
}

/**
 * `availableOn` narrows the list to turfs with at least one bookable
 * (`available`) slot on that date. Past dates can never be booked — the
 * public slot listing treats them the same way — so they match nothing
 * instead of returning an error.
 */
async function applyAvailabilityFilter(
  filter: QueryFilter<ITurf>,
  availableOn: string | undefined,
): Promise<void> {
  if (!availableOn) return;

  const date = parseDateOnly(availableOn);
  if (!date || isPastDateOnly(date)) {
    filter._id = { $in: [] };
    return;
  }

  const turfIds = await Slot.distinct("turf", {
    date,
    status: "available",
  });
  filter._id = { $in: turfIds };
}

async function listTurfs(
  query: ListQuery,
  scope: ListScope,
): Promise<TurfListResult> {
  const filter = buildListFilter(query, scope);
  await applyAvailabilityFilter(filter, query.availableOn);
  const skip = (query.page - 1) * query.limit;

  // Run the page query and total count together for one consistent response.
  const [turfs, total] = await Promise.all([
    Turf.find(filter)
      .sort(SORT_MAP[query.sort])
      .skip(skip)
      .limit(query.limit)
      .populate("owner", "name"),
    Turf.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / query.limit);

  return {
    turfs: turfs.map(toPublicTurf),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

/** Loads a turf and its owner's public name, or throws a 404. */
async function findTurfOrThrow(turfId: string): Promise<TurfDocument> {
  const turf = await Turf.findById(turfId).populate("owner", "name");

  if (!turf) {
    throw new AppError(404, "Turf not found.");
  }

  return turf;
}

// ---------------------------------------------------------------------------
// Public browsing
// ---------------------------------------------------------------------------

/** GET /api/turfs — active turfs only, with search, filters and pagination. */
export function listPublicTurfs(query: PublicTurfListQuery): Promise<TurfListResult> {
  return listTurfs(query, { publicOnly: true });
}

/** GET /api/turfs/:id — a single active turf. Inactive turfs return 404. */
export async function getPublicTurf(turfId: string): Promise<PublicTurf> {
  const turf = await findTurfOrThrow(turfId);

  if (!turf.isActive) {
    // Do not reveal that a hidden turf exists to public visitors.
    throw new AppError(404, "Turf not found.");
  }

  return toPublicTurf(turf);
}

// ---------------------------------------------------------------------------
// Owner / admin management
// ---------------------------------------------------------------------------

/**
 * GET /api/turfs/manage — owners get their own turfs (active and hidden),
 * admins get every turf. Optional `status`, search, filters and pagination.
 */
export function listManagedTurfs(
  query: ManageTurfListQuery,
  user: PublicUser,
): Promise<TurfListResult> {
  assertCanManageTurfs(user);

  // The owner scope comes from the verified session, never from the query.
  return listTurfs(query, {
    publicOnly: false,
    ownerId: user.role === "owner" ? user.id : undefined,
    status: query.status,
  });
}

/** GET /api/turfs/manage/:id — read any own turf (owner) or any turf (admin). */
export async function getManagedTurf(
  turfId: string,
  user: PublicUser,
): Promise<PublicTurf> {
  assertCanManageTurfs(user);

  const turf = await findTurfOrThrow(turfId);
  assertCanManageTurf(turf, user);

  return toPublicTurf(turf);
}

/**
 * POST /api/turfs — creates a turf owned by the logged-in user.
 * The owner is always `req.user.id`; client-supplied owner fields are rejected
 * by the strict Zod schema before this function runs.
 */
export async function createTurf(
  input: CreateTurfInput,
  user: PublicUser,
): Promise<PublicTurf> {
  assertCanManageTurfs(user);

  const turf = await Turf.create({
    owner: new Types.ObjectId(user.id),
    name: input.name,
    description: input.description,
    address: input.address,
    sports: input.sports,
    pricePerHour: input.pricePerHour,
    openTime: input.openTime,
    closeTime: input.closeTime,
    amenities: input.amenities,
    images: input.images,
    isActive: input.isActive,
  });

  await turf.populate("owner", "name");
  return toPublicTurf(turf);
}

/**
 * PATCH /api/turfs/:id — updates only the supplied fields.
 * Owners may update their own turfs; admins may update any turf. The owner
 * field can never be changed here.
 */
export async function updateTurf(
  turfId: string,
  input: UpdateTurfInput,
  user: PublicUser,
): Promise<PublicTurf> {
  assertCanManageTurfs(user);

  const turf = await findTurfOrThrow(turfId);
  assertCanManageTurf(turf, user);

  // Copy fields explicitly so only known, validated values can be written.
  if (input.name !== undefined) turf.name = input.name;
  if (input.description !== undefined) turf.description = input.description;
  if (input.address !== undefined) turf.set("address", input.address);
  if (input.sports !== undefined) turf.sports = input.sports;
  if (input.pricePerHour !== undefined) turf.pricePerHour = input.pricePerHour;
  if (input.openTime !== undefined) turf.openTime = input.openTime;
  if (input.closeTime !== undefined) turf.closeTime = input.closeTime;
  if (input.amenities !== undefined) turf.amenities = input.amenities;
  if (input.images !== undefined) turf.images = input.images;
  if (input.isActive !== undefined) turf.isActive = input.isActive;

  // Saving runs all Mongoose schema validators, including the rule that
  // closeTime must be after openTime when only one of them was changed.
  await turf.save();

  return toPublicTurf(turf);
}

/** DELETE /api/turfs/:id — owners delete their own turfs; admins delete any. */
export async function deleteTurf(turfId: string, user: PublicUser): Promise<void> {
  assertCanManageTurfs(user);

  const turf = await findTurfOrThrow(turfId);
  assertCanManageTurf(turf, user);

  await turf.deleteOne();
}
