import { Schema, model, type HydratedDocument } from "mongoose";
import {
  USER_ROLES,
  USER_STATUSES,
  type UserRole,
  type UserStatus,
} from "../constants/user.js";

export interface IUser {
  name: string;
  email: string;
  /** bcrypt hash for email/password accounts. Never selected or serialised by default. */
  passwordHash?: string;
  /** Google account id ("sub" claim) for Google sign-in accounts. */
  googleId?: string;
  avatarUrl?: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

// Defence in depth: even if a document is serialised directly, secrets are removed.
function stripSensitiveFields(
  _doc: unknown,
  ret: Record<string, unknown>,
): Record<string, unknown> {
  delete ret.passwordHash;
  delete ret.googleId;
  return ret;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [80, "Name must be at most 80 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email address"],
    },
    // Optional because Google-only accounts do not have a password.
    passwordHash: { type: String, select: false },
    // Sparse unique index: many documents may omit googleId, but no two can share one.
    googleId: { type: String, unique: true, sparse: true, select: false },
    avatarUrl: { type: String, trim: true, default: null },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: "Role must be player, owner or admin",
      },
      default: "player",
    },
    status: {
      type: String,
      enum: {
        values: USER_STATUSES,
        message: "Status must be active or blocked",
      },
      default: "active",
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripSensitiveFields },
    toObject: { transform: stripSensitiveFields },
  },
);

export const User = model<IUser>("User", userSchema);
