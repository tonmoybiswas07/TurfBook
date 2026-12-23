"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthCard, AuthCardLoading } from "@/components/auth/AuthCard";
import { FormField } from "@/components/auth/FormField";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { describeAuthError } from "@/components/auth/formErrors";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderIcon,
} from "@/components/ui/Icons";
import { authHref, getPostAuthPath, getSafeNextPath } from "@/lib/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const { status, user, login, loginWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = getSafeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in (or just logged in)? Go to the intended page or dashboard.
  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(getPostAuthPath(user, nextParam));
    }
  }, [status, user, nextParam, router]);

  if (status === "loading") {
    return <AuthCardLoading label="Checking your session…" />;
  }

  if (status === "authenticated") {
    return <AuthCardLoading label="Taking you to your dashboard…" />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Enter a valid email address.";
    }
    if (!password) {
      errors.password = "Password is required.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      // The effect above redirects once the auth state becomes "authenticated".
    } catch (error) {
      const described = describeAuthError(error);
      setFieldErrors(described.fieldErrors);
      setFormError(described.formError);
      setSubmitting(false);
    }
  }

  async function handleGoogleCredential(credential: string) {
    setFormError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
    } catch (error) {
      const described = describeAuthError(error);
      setFieldErrors(described.fieldErrors);
      setFormError(described.formError);
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      eyebrow="Welcome back"
      title="Log in"
      description="Pick up where you left off — find a game, manage your venue or keep TurfBook running."
    >
      {formError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <p>{formError}</p>
        </div>
      ) : null}

      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        onError={setFormError}
        text="signin_with"
        disabled={submitting}
      />

      <div className="my-6 flex items-center gap-3 font-mono text-[10px] tracking-[0.2em] text-mist-400 uppercase">
        <span aria-hidden className="h-px flex-1 bg-white/10" />
        or continue with email
        <span aria-hidden className="h-px flex-1 bg-white/10" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          disabled={submitting}
        />

        <FormField
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          disabled={submitting}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="grid size-9 place-items-center rounded-lg text-mist-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-400"
            >
              {showPassword ? (
                <EyeOffIcon className="size-4.5" />
              ) : (
                <EyeIcon className="size-4.5" />
              )}
            </button>
          }
        />

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-pitch-500 px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:bg-pitch-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <LoaderIcon className="size-4 animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              Log in
              <ArrowRightIcon className="size-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-mist-300">
        New to TurfBook?{" "}
        <Link
          href={authHref("/register", nextParam)}
          className="font-semibold text-pitch-300 underline-offset-4 transition hover:text-pitch-200 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
