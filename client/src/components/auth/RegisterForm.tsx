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

export function RegisterForm() {
  const { status, user, register, loginWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = getSafeNextPath(searchParams.get("next"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in (or just registered)? Go to the intended page or dashboard.
  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(getPostAuthPath(user, nextParam));
    }
  }, [status, user, nextParam, router]);

  if (status === "loading") {
    return <AuthCardLoading label="Checking your session…" />;
  }

  if (status === "authenticated") {
    return <AuthCardLoading label="Setting up your dashboard…" />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const errors: Record<string, string> = {};

    if (trimmedName.length < 2) {
      errors.name = "Name must be at least 2 characters.";
    } else if (trimmedName.length > 80) {
      errors.name = "Name must be at most 80 characters.";
    }

    if (!trimmedEmail) {
      errors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = "Enter a valid email address.";
    }

    if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (password.length > 72) {
      errors.password = "Password must be at most 72 characters.";
    } else if (!/[A-Za-z]/.test(password)) {
      errors.password = "Password must include at least one letter.";
    } else if (!/\d/.test(password)) {
      errors.password = "Password must include at least one number.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({ name: trimmedName, email: trimmedEmail, password });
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
      eyebrow="Join TurfBook"
      title="Create account"
      description="New accounts start as player accounts, ready to book turfs. Owner and admin accounts are assigned by the TurfBook team."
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
        text="signup_with"
        disabled={submitting}
      />

      <div className="my-6 flex items-center gap-3 font-mono text-[10px] tracking-[0.2em] text-mist-400 uppercase">
        <span aria-hidden className="h-px flex-1 bg-white/10" />
        or sign up with email
        <span aria-hidden className="h-px flex-1 bg-white/10" />
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          label="Full name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Alex Morgan"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fieldErrors.name}
          disabled={submitting}
        />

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
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          hint="At least 8 characters, including a letter and a number."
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
              Creating account…
            </>
          ) : (
            <>
              Create player account
              <ArrowRightIcon className="size-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-mist-300">
        Already have an account?{" "}
        <Link
          href={authHref("/login", nextParam)}
          className="font-semibold text-pitch-300 underline-offset-4 transition hover:text-pitch-200 hover:underline"
        >
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
