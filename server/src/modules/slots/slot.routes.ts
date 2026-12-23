import { Router, type RequestHandler } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  createSlotHandler,
  deleteSlotHandler,
  getManagedSlotHandler,
  getPublicSlotHandler,
  listManagedSlotsHandler,
  updateSlotHandler,
} from "./slot.controller.js";
import {
  createSlotSchema,
  manageSlotListQuerySchema,
  slotIdParamsSchema,
  updateSlotSchema,
} from "./slot.validation.js";

export const slotRouter = Router();

// Slot creation/editing is an owner/admin action. The role is always read
// fresh from MongoDB, and ownership of the turf is checked in the service.
const managerOnly: RequestHandler[] = [
  verifyToken,
  checkBlocked,
  authorizeRoles("owner", "admin"),
];

// ---------------------------------------------------------------------------
// Owner / admin management (static routes first, before "/:id")
// ---------------------------------------------------------------------------

slotRouter.get(
  "/manage",
  ...managerOnly,
  validateRequest({ query: manageSlotListQuerySchema }),
  listManagedSlotsHandler,
);

slotRouter.get(
  "/manage/:id",
  ...managerOnly,
  validateRequest({ params: slotIdParamsSchema }),
  getManagedSlotHandler,
);

slotRouter.post(
  "/",
  ...managerOnly,
  validateRequest({ body: createSlotSchema }),
  createSlotHandler,
);

slotRouter.patch(
  "/:id",
  ...managerOnly,
  validateRequest({ params: slotIdParamsSchema, body: updateSlotSchema }),
  updateSlotHandler,
);

slotRouter.delete(
  "/:id",
  ...managerOnly,
  validateRequest({ params: slotIdParamsSchema }),
  deleteSlotHandler,
);

// ---------------------------------------------------------------------------
// Public slot details (for the booking confirmation page)
// ---------------------------------------------------------------------------

slotRouter.get(
  "/:id",
  validateRequest({ params: slotIdParamsSchema }),
  getPublicSlotHandler,
);
