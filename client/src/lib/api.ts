/**
 * Tiny fetch wrapper for the TurfBook API.
 *
 * - Always sends cookies (credentials: "include") so the HttpOnly JWT cookie
 *   reaches the API.
 * - Adds the double-submit CSRF header to every non-GET request.
 * - Converts API error responses into a typed `ApiError`.
 */

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001"
).replace(/\/+$/, "");

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  message: string;
  errors?: FieldError[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors: FieldError[];

  constructor(status: number, message: string, errors: FieldError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
}

export const CSRF_COOKIE_NAME = "turfbook_csrf";
export const CSRF_HEADER_NAME = "X-CSRF-Token";

/**
 * The latest CSRF token, kept in memory.
 * Login/register/google responses rotate it, so we remember the new value
 * without needing to read the cookie again (which also works when the API is
 * on a different domain from the web app).
 */
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;

  const prefix = `${CSRF_COOKIE_NAME}=`;
  const match = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix));

  return match ? decodeURIComponent(match.slice(prefix.length)) : null;
}

/** Fetches a fresh CSRF token from the server (creates the cookie if needed). */
async function requestCsrfToken(): Promise<string> {
  const response = await fetch(`${API_URL}/api/auth/csrf`, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "include",
    cache: "no-store",
  });

  let payload: ApiSuccess<{ csrfToken: string }> | ApiFailure | null = null;
  try {
    payload = (await response.json()) as ApiSuccess<{ csrfToken: string }> | ApiFailure;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.success === false) {
    const message =
      payload && "message" in payload ? payload.message : "Could not start a secure session.";
    throw new ApiError(response.status, message);
  }

  csrfToken = payload.data.csrfToken;
  return csrfToken;
}

async function getCsrfToken(forceRefresh = false): Promise<string> {
  // A forced refresh is used when the server says our token is stale; in that
  // case ask the server directly because the cookie may hold the right value.
  if (!forceRefresh) {
    if (csrfToken) return csrfToken;
    const fromCookie = readCsrfCookie();
    if (fromCookie) {
      csrfToken = fromCookie;
      return csrfToken;
    }
  }
  return requestCsrfToken();
}

async function readPayload<T>(
  response: Response,
): Promise<ApiSuccess<T> | ApiFailure | null> {
  try {
    return (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    return null;
  }
}

/**
 * Calls the API and returns the `data` field of a successful response.
 * Throws `ApiError` with the server's message (and field errors, if any).
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const needsCsrf = method !== "GET";
  const hasBody = options.body !== undefined;

  // Retry once if the server rejects a stale CSRF token (403).
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (hasBody) headers["Content-Type"] = "application/json";
    if (needsCsrf) headers[CSRF_HEADER_NAME] = await getCsrfToken(attempt > 0);

    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: hasBody ? JSON.stringify(options.body) : undefined,
        credentials: "include",
        cache: "no-store",
        signal: options.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ApiError(
        0,
        "Unable to reach the TurfBook server. Please check your connection and try again.",
      );
    }

    const payload = await readPayload<T>(response);

    if (response.ok && payload && payload.success) {
      return payload.data;
    }

    const message =
      payload && "message" in payload && payload.message
        ? payload.message
        : `Request failed with status ${response.status}`;
    const errors =
      payload && "errors" in payload && Array.isArray(payload.errors)
        ? payload.errors
        : [];

    if (needsCsrf && attempt === 0 && response.status === 403 && /csrf/i.test(message)) {
      continue;
    }

    throw new ApiError(response.status, message, errors);
  }

  // The loop always returns or throws; this line only satisfies TypeScript.
  throw new ApiError(500, "Something went wrong. Please try again.");
}
