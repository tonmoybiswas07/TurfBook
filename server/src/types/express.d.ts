import type { PublicUser } from "../utils/publicUser.js";

declare global {
  namespace Express {
    interface Request {
      /**
       * The authenticated user, attached by `verifyToken` after the JWT has
       * been verified and the user has been loaded from MongoDB.
       */
      user?: PublicUser;
    }
  }
}

export {};
