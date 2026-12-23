import type { UserRole, UserStatus } from "../constants/user.js";
import type { UserDocument } from "../models/User.js";

/**
 * The only user fields that are ever sent to the client.
 * Password hashes, Google ids and other internals are never included.
 */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: Date;
}

/** Maps a Mongoose user document to a safe, explicit public shape. */
export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl ?? null,
    createdAt: user.createdAt,
  };
}
