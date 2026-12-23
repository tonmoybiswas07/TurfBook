import { Router, type RequestHandler } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  createTurfHandler,
  deleteTurfHandler,
  getManageTurf,
  getTurf,
  listManageTurfs,
  listTurfs,
  updateTurfHandler,
} from "./turf.controller.js";
import {
  createTurfSchema,
  manageTurfListQuerySchema,
  publicTurfListQuerySchema,
  turfIdParamsSchema,
  updateTurfSchema,
} from "./turf.validation.js";

export const turfRouter = Router();

// A valid session, an active account and an owner/admin role are required
// for every private management route. The role is read fresh from MongoDB.
const managerOnly: RequestHandler[] = [
  verifyToken,
  checkBlocked,
  authorizeRoles("owner", "admin"),
];

// ---------------------------------------------------------------------------
// Public browsing (active turfs only)
// ---------------------------------------------------------------------------

turfRouter.get(
  "/",
  validateRequest({ query: publicTurfListQuerySchema }),
  listTurfs,
);

// ---------------------------------------------------------------------------
// Owner / admin management
// IMPORTANT: these static `/manage` routes are registered before `/:id`,
// otherwise Express would treat "manage" as a turf id.
// ---------------------------------------------------------------------------

turfRouter.get(
  "/manage",
  ...managerOnly,
  validateRequest({ query: manageTurfListQuerySchema }),
  listManageTurfs,
);

turfRouter.get(
  "/manage/:id",
  ...managerOnly,
  validateRequest({ params: turfIdParamsSchema }),
  getManageTurf,
);

turfRouter.post(
  "/",
  ...managerOnly,
  validateRequest({ body: createTurfSchema }),
  createTurfHandler,
);

turfRouter.patch(
  "/:id",
  ...managerOnly,
  validateRequest({ params: turfIdParamsSchema, body: updateTurfSchema }),
  updateTurfHandler,
);

turfRouter.delete(
  "/:id",
  ...managerOnly,
  validateRequest({ params: turfIdParamsSchema }),
  deleteTurfHandler,
);

// ---------------------------------------------------------------------------
// Public details (keep last so it only matches a single id segment)
// ---------------------------------------------------------------------------

turfRouter.get(
  "/:id",
  validateRequest({ params: turfIdParamsSchema }),
  getTurf,
);
