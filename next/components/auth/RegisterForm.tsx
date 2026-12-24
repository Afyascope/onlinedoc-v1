"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { Link } from "next-view-transitions";
import { useParams } from "next/navigation";
import type { PublicRegistrationRole } from "@/types/auth";
import { safeAuthRedirect } from "@/lib/auth-redirect.mjs";
import { PasswordInput } from "@/components/auth/PasswordInput";

export function RegisterForm() {
  const searchParams = useSearchParams();
  const params = useParams<{ locale: string }>();
  const locale = params?.locale ?? "en";
  const { register } = useAuth();
  const redirectTo = safeAuthRedirect(searchParams.get("redirect"), "");
  const redirectQuery = redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<PublicRegistrationRole>("patient");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Full name is required");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (!acceptedTerms) {
      setError("You must accept the Terms and Conditions");
      return;
    }

    setIsLoading(true);

    const result = await register(
      name,
      email,
      password,
      role,
      redirectTo || (role === "patient" ? "/complete-profile" : undefined),
    );
    setIsLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccess(true);
  };

  if (success) {
    return (
      <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 text-center shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--od-brand)]/50 bg-[var(--od-brand)]/10">
          <svg
            aria-hidden="true"
            className="h-6 w-6 text-[var(--od-brand-hover)]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Account created
        </h1>
        <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
          {role === "clinician"
            ? "We sent a verification email. After verification, an administrator will review and approve your account."
            : "We sent a verification email. Please check your inbox to verify your email address."}
        </p>
        <Link
          href={`/login${redirectQuery}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-[10px] bg-[var(--od-primary)] px-6 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      <div className="mb-6">
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Create your account
        </h1>
        <p className="mt-1 text-sm leading-[22px] text-[var(--od-muted)]">
          Join OnlineDoc for trusted healthcare
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Full name
          </label>
          <input
            id="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="od-auth-input h-11 w-full rounded-[10px] border border-[var(--od-border)] bg-[var(--od-surface)] px-3.5 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--od-muted)]/70 focus:border-[var(--od-brand-hover)] focus:ring-2 focus:ring-[var(--od-brand)]/25"
            placeholder="John Doe"
            autoComplete="name"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="od-auth-input h-11 w-full rounded-[10px] border border-[var(--od-border)] bg-[var(--od-surface)] px-3.5 text-sm leading-[22px] text-[var(--od-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--od-muted)]/70 focus:border-[var(--od-brand-hover)] focus:ring-2 focus:ring-[var(--od-brand)]/25"
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Password
          </label>
          <PasswordInput
            id="reg-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
            autoComplete="new-password"
            aria-describedby="reg-password-hint"
          />
          <p
            id="reg-password-hint"
            className="mt-1.5 text-xs leading-[18px] text-[var(--od-muted)]"
          >
            Password must be at least 8 characters
          </p>
        </div>

        <div>
          <label
            htmlFor="confirm"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Confirm password
          </label>
          <PasswordInput
            id="confirm"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat your password"
            autoComplete="new-password"
          />
        </div>

        <div role="group" aria-labelledby="role-label">
          <span
            id="role-label"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            I am a
          </span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={role === "patient"}
              onClick={() => setRole("patient")}
              className={`min-h-11 rounded-[10px] border px-3 py-2.5 text-sm font-medium leading-[22px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2 ${
                role === "patient"
                  ? "border-[var(--od-brand-hover)] bg-[var(--od-brand)]/10 text-[var(--od-primary)]"
                  : "border-[var(--od-border)] bg-[var(--od-surface)] text-[var(--od-muted)] hover:border-[var(--od-muted)]/40 hover:bg-[var(--od-bg)]"
              }`}
            >
              Patient
            </button>
            <button
              type="button"
              aria-pressed={role === "clinician"}
              onClick={() => setRole("clinician")}
              className={`min-h-11 rounded-[10px] border px-3 py-2.5 text-sm font-medium leading-[22px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2 ${
                role === "clinician"
                  ? "border-[var(--od-brand-hover)] bg-[var(--od-brand)]/10 text-[var(--od-primary)]"
                  : "border-[var(--od-border)] bg-[var(--od-surface)] text-[var(--od-muted)] hover:border-[var(--od-muted)]/40 hover:bg-[var(--od-bg)]"
              }`}
            >
              Clinician
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 py-1">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded-[4px] border border-[var(--od-border)] accent-[var(--od-brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
          />
          <span className="text-sm leading-[22px] text-[var(--od-muted)]">
            I accept the{" "}
            <a
              href={`/${locale}/terms-of-service`}
              className="whitespace-nowrap font-medium text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-2 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
            >
              Terms and Conditions
            </a>{" "}
            and{" "}
            <a
              href={`/${locale}/privacy-policy`}
              className="whitespace-nowrap font-medium text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-2 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
            >
              Privacy Policy
            </a>
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] border border-[var(--od-error)]/30 bg-[#FEF2F2] px-3.5 py-3"
          >
            <p className="break-words text-sm leading-[22px] text-[var(--od-error-text)]">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          aria-busy={isLoading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--od-primary)] px-5 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
              />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className="mt-6 border-t border-[var(--od-border)] pt-5 text-center text-sm leading-[22px] text-[var(--od-muted)]">
        Already have an account?{" "}
        <Link
          href={`/login${redirectQuery}`}
          className="font-medium text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
