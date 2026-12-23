import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createSlot,
  deleteSlot,
  getManagedSlot,
  getPublicSlot,
  listManagedSlots,
  listPublicTurfSlots,
  updateSlot,
} from "./slot.service.js";
import type {
  CreateSlotInput,
  ManageSlotListQuery,
  UpdateSlotInput,
} from "./slot.validation.js";

interface TurfIdParams {
  id: string;
}

interface SlotIdParams {
  id: string;
}

interface PublicTurfSlotsQuery {
  date: string;
}

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/** GET /api/turfs/:id/slots?date=YYYY-MM-DD — public available slots. */
export async function listPublicTurfSlotsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const { id } = req.params as unknown as TurfIdParams;
  const query = res.locals.query as PublicTurfSlotsQuery;
  const result = await listPublicTurfSlots(id, query.date);

  res.status(200).json({
    success: true,
    message: "Available slots fetched successfully",
    data: result,
  });
}

/** GET /api/slots/:id — public slot details for an active turf. */
export async function getPublicSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const { id } = req.params as unknown as SlotIdParams;
  const slot = await getPublicSlot(id);

  res.status(200).json({
    success: true,
    message: "Slot fetched successfully",
    data: { slot },
  });
}

/** GET /api/slots/manage — own turfs' slots (owner) or all slots (admin). */
export async function listManagedSlotsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const query = res.locals.query as ManageSlotListQuery;
  const result = await listManagedSlots(query, user);

  res.status(200).json({
    success: true,
    message: "Slots fetched successfully",
    data: result,
  });
}

/** GET /api/slots/manage/:id — read one manageable slot. */
export async function getManagedSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as SlotIdParams;
  const slot = await getManagedSlot(id, user);

  res.status(200).json({
    success: true,
    message: "Slot fetched successfully",
    data: { slot },
  });
}

/** POST /api/slots — create a slot for an own turf (owner) or any turf (admin). */
export async function createSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const input = req.body as CreateSlotInput;
  const slot = await createSlot(input, user);

  res.status(201).json({
    success: true,
    message: "Slot created successfully",
    data: { slot },
  });
}

/** PATCH /api/slots/:id — update an available or blocked slot. */
export async function updateSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as SlotIdParams;
  const input = req.body as UpdateSlotInput;
  const slot = await updateSlot(id, input, user);

  res.status(200).json({
    success: true,
    message: "Slot updated successfully",
    data: { slot },
  });
}

/** DELETE /api/slots/:id — delete an unbooked slot. */
export async function deleteSlotHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as SlotIdParams;
  await deleteSlot(id, user);

  res.status(200).json({
    success: true,
    message: "Slot deleted successfully",
    data: null,
  });
}
