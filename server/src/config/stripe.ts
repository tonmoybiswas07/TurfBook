import Stripe from "stripe";
import { env } from "./env.js";

/**
 * One shared Stripe client for the whole API (Stage 5 — test mode only).
 *
 * The secret key lives in `server/.env` and never reaches the browser: only
 * this server-side module instantiates the SDK. The client is created lazily
 * so the API can start (and `/api/health` keeps working) before Stripe keys
 * are configured.
 */
let stripeClient: Stripe | null = null;

/** Test-only override so automated tests can stub network calls. */
let testClient: Stripe | null = null;

/** True when both a secret key and a webhook signing secret are configured. */
export function isStripeConfigured(): boolean {
  return (
    env.STRIPE_SECRET_KEY.trim().length > 0 &&
    env.STRIPE_WEBHOOK_SECRET.trim().length > 0
  );
}

/** True when a secret key alone is enough to create Checkout sessions. */
export function hasStripeSecretKey(): boolean {
  return env.STRIPE_SECRET_KEY.trim().length > 0;
}

/** Returns the shared Stripe client, creating it on first use. */
export function getStripe(): Stripe {
  if (testClient) return testClient;
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

/**
 * Swaps the shared client in tests (and pass `null` to restore the default).
 * Tests still use the real signature-verification helpers — they are pure
 * crypto and make no network calls.
 */
export function setStripeForTests(client: Stripe | null): void {
  testClient = client;
  stripeClient = null;
}
