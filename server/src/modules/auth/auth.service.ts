import { verifyGoogleIdToken } from "../../config/google.js";
import { User, type UserDocument } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import { toPublicUser, type PublicUser } from "../../utils/publicUser.js";
import type {
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
} from "./auth.validation.js";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const BLOCKED_ACCOUNT_MESSAGE =
  "Your account has been blocked. Please contact support.";

function assertAccountIsActive(user: UserDocument): void {
  if (user.status === "blocked") {
    throw new AppError(403, BLOCKED_ACCOUNT_MESSAGE);
  }
}

/**
 * Registers a new email/password account.
 * Public registrations are ALWAYS created as active players.
 */
export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const existingUser = await User.findOne({ email: input.email });

  if (existingUser) {
    throw new AppError(409, "An account with this email already exists.");
  }

  const passwordHash = await hashPassword(input.password);

  // Role and status are set here on the server and never taken from the request.
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: "player",
    status: "active",
  });

  return toPublicUser(user);
}

/** Checks email + password and returns the safe public user. */
export async function loginUser(input: LoginInput): Promise<PublicUser> {
  // passwordHash is excluded by default, so ask for it explicitly for this check.
  const user = await User.findOne({ email: input.email }).select("+passwordHash");

  // Use the same message for "no such email" and "wrong password" so attackers
  // cannot find out which emails are registered.
  if (!user || !user.passwordHash) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const isPasswordValid = await verifyPassword(input.password, user.passwordHash);

  if (!isPasswordValid) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  assertAccountIsActive(user);
  return toPublicUser(user);
}

/**
 * Signs in with a Google ID token that has been verified on the server.
 * - Existing Google user: log in.
 * - Existing email/password user with the same verified Google email: link accounts.
 * - New user: create an active player account.
 */
export async function loginWithGoogle(
  input: GoogleAuthInput,
): Promise<{ user: PublicUser; isNewUser: boolean }> {
  const profile = await verifyGoogleIdToken(input.credential);

  let user = await User.findOne({ googleId: profile.googleId });

  if (user) {
    assertAccountIsActive(user);
    return { user: toPublicUser(user), isNewUser: false };
  }

  user = await User.findOne({ email: profile.email });

  if (user) {
    assertAccountIsActive(user);

    // Link this Google account to the existing email/password account.
    user.googleId = profile.googleId;
    if (!user.avatarUrl && profile.avatarUrl) {
      user.avatarUrl = profile.avatarUrl;
    }
    await user.save();

    return { user: toPublicUser(user), isNewUser: false };
  }

  user = await User.create({
    name: profile.name,
    email: profile.email,
    googleId: profile.googleId,
    avatarUrl: profile.avatarUrl,
    role: "player",
    status: "active",
  });

  return { user: toPublicUser(user), isNewUser: true };
}
