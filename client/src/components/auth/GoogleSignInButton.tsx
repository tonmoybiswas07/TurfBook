"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleIcon, LoaderIcon } from "@/components/ui/Icons";

const GOOGLE_SCRIPT_ID = "google-identity-services";
const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let googleScriptPromise: Promise<void> | null = null;

/** Loads Google Identity Services once per page. */
function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();

  if (!googleScriptPromise) {
    googleScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.id = GOOGLE_SCRIPT_ID;
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener("load", () => resolve(), { once: true });
      script.addEventListener(
        "error",
        () => {
          googleScriptPromise = null; // allow a retry on the next mount
          script.remove();
          reject(new Error("Failed to load Google Identity Services"));
        },
        { once: true },
      );
      document.head.appendChild(script);
    });
  }

  return googleScriptPromise;
}

interface GoogleSignInButtonProps {
  /** Called with the Google ID token ("credential") chosen by the user. */
  onCredential: (credential: string) => void | Promise<void>;
  /** Called when the Google popup closes without choosing an account. */
  onError?: (message: string) => void;
  text?: "signin_with" | "signup_with" | "continue_with";
  /** Disable clicks while a request is already in flight. */
  disabled?: boolean;
}

/**
 * Renders the official Google "Continue with Google" button.
 *
 * The browser only receives a signed ID token from Google; it is sent to our
 * API (`POST /api/auth/google`) where the server verifies it. If no client id
 * is configured (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`), a disabled button with a
 * short explanation is shown instead.
 */
export function GoogleSignInButton({
  onCredential,
  onError,
  text = "continue_with",
  disabled = false,
}: GoogleSignInButtonProps) {
  const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptState, setScriptState] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  // Keep the latest callbacks without re-initialising Google on every render.
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  });

  // 1. Load Google's script.
  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled) return;
        setScriptState(window.google?.accounts?.id ? "ready" : "error");
      })
      .catch(() => {
        if (!cancelled) setScriptState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  // 2. Initialise Google Identity Services and draw its button.
  useEffect(() => {
    if (!clientId || scriptState !== "ready") return;

    const container = containerRef.current;
    const googleId = window.google?.accounts?.id;
    if (!container || !googleId) return;

    googleId.initialize({
      client_id: clientId,
      context: text === "signup_with" ? "signup" : "signin",
      callback: (response) => {
        if (response.credential) {
          void onCredentialRef.current(response.credential);
        } else {
          onErrorRef.current?.(
            "Google did not return a sign-in credential. Please try again.",
          );
        }
      },
    });

    const renderButton = () => {
      const width = Math.max(
        200,
        Math.min(Math.floor(container.clientWidth) || 320, 400),
      );
      container.innerHTML = "";
      googleId.renderButton(container, {
        type: "standard",
        theme: "outline",
        size: "large",
        text,
        shape: "pill",
        logo_alignment: "center",
        width,
      });
    };

    renderButton();

    // Google's button is an iframe with a fixed pixel width, so redraw it when
    // the card changes size (for example on mobile).
    let lastWidth = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (Math.abs(container.clientWidth - lastWidth) < 12) return;
      lastWidth = container.clientWidth;
      renderButton();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      container.innerHTML = "";
    };
  }, [clientId, scriptState, text]);

  const isLoading = Boolean(clientId) && scriptState === "loading";
  const unavailableReason = !clientId
    ? "Google sign-in isn't configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID to enable it."
    : scriptState === "error"
      ? "Google sign-in couldn't load. Check your connection and refresh the page."
      : null;

  return (
    <div className="w-full">
      {clientId && scriptState === "ready" ? (
        <div
          ref={containerRef}
          className={`flex min-h-11 w-full justify-center overflow-hidden ${
            disabled ? "pointer-events-none opacity-60" : ""
          }`}
        />
      ) : (
        <button
          type="button"
          disabled
          className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-white/15 bg-white px-5 py-3 text-sm font-semibold text-navy-950 opacity-60"
        >
          {isLoading ? (
            <LoaderIcon className="size-5 animate-spin text-navy-700" />
          ) : (
            <GoogleIcon className="size-5" />
          )}
          {isLoading ? "Loading Google sign-in…" : "Continue with Google"}
        </button>
      )}

      {unavailableReason ? (
        <p className="mt-2 text-center text-xs leading-relaxed text-mist-400">
          {unavailableReason}
        </p>
      ) : null}
    </div>
  );
}
