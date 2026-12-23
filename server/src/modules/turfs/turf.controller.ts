import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createTurf,
  deleteTurf,
  getManagedTurf,
  getPublicTurf,
  listManagedTurfs,
  listPublicTurfs,
  updateTurf,
} from "./turf.service.js";
import type {
  CreateTurfInput,
  ManageTurfListQuery,
  PublicTurfListQuery,
  UpdateTurfInput,
} from "./turf.validation.js";

/** Route params after `validateRequest` has checked the id format. */
interface TurfIdParams {
  id: string;
}

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/** GET /api/turfs — public list of active turfs. */
export async function listTurfs(req: Request, res: Response): Promise<void> {
  // validateRequest stores the parsed query here (req.query is read-only).
  const query = res.locals.query as PublicTurfListQuery;
  const result = await listPublicTurfs(query);

  res.status(200).json({
    success: true,
    message: "Turfs fetched successfully",
    data: result,
  });
}

/** GET /api/turfs/:id — public details of one active turf. */
export async function getTurf(req: Request, res: Response): Promise<void> {
  const { id } = req.params as unknown as TurfIdParams;
  const turf = await getPublicTurf(id);

  res.status(200).json({
    success: true,
    message: "Turf fetched successfully",
    data: { turf },
  });
}

/** GET /api/turfs/manage — owner's turfs or every turf for an admin. */
export async function listManageTurfs(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const query = res.locals.query as ManageTurfListQuery;
  const result = await listManagedTurfs(query, user);

  res.status(200).json({
    success: true,
    message: "Turfs fetched successfully",
    data: result,
  });
}

/** GET /api/turfs/manage/:id — read one turf for editing. */
export async function getManageTurf(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as TurfIdParams;
  const turf = await getManagedTurf(id, user);

  res.status(200).json({
    success: true,
    message: "Turf fetched successfully",
    data: { turf },
  });
}

/** POST /api/turfs — create a turf owned by the logged-in user. */
export async function createTurfHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const input = req.body as CreateTurfInput;
  const turf = await createTurf(input, user);

  res.status(201).json({
    success: true,
    message: "Turf created successfully",
    data: { turf },
  });
}

/** PATCH /api/turfs/:id — update an own turf (owner) or any turf (admin). */
export async function updateTurfHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const input = req.body as UpdateTurfInput;
  const { id } = req.params as unknown as TurfIdParams;
  const turf = await updateTurf(id, input, user);

  res.status(200).json({
    success: true,
    message: "Turf updated successfully",
    data: { turf },
  });
}

/** DELETE /api/turfs/:id — delete an own turf (owner) or any turf (admin). */
export async function deleteTurfHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as TurfIdParams;
  await deleteTurf(id, user);

  res.status(200).json({
    success: true,
    message: "Turf deleted successfully",
    data: null,
  });
}
