import { OAuth2Client } from "google-auth-library";
import { env } from "./env.js";
import { AppError } from "../utils/AppError.js";

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID || undefined);

/**
 * Verifies a Google ID token ("credential") on the server.
 *
 * The token comes from Google Identity Services in the browser. Google's
 * library checks the signature, issuer, expiry and that the token was issued
 * for OUR client id (`audience`). Only after those checks pass do we trust
 * the email address and Google account id inside the token.
 */
export async function verifyGoogleIdToken(
  idToken: string,
): Promise<GoogleProfile> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      "Google sign-in is not configured on the server. Set GOOGLE_CLIENT_ID to enable it.",
    );
  }

  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    // Never leak Google's internal error details to the client.
    throw new AppError(401, "Google sign-in failed. Please try again.");
  }

  if (!payload?.sub || !payload.email) {
    throw new AppError(401, "Google sign-in failed: incomplete account information.");
  }

  if (!payload.email_verified) {
    throw new AppError(401, "Your Google email address is not verified.");
  }

  const email = payload.email.toLowerCase();

  return {
    googleId: payload.sub,
    email,
    name: payload.name?.trim() || email.split("@")[0] || "TurfBook User",
    avatarUrl: payload.picture ?? null,
  };
}
