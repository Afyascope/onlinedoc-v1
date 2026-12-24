"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { Link } from "next-view-transitions";
import { getDashboardPath } from "@/lib/clinician-status";
import { safeAuthRedirect } from "@/lib/auth-redirect.mjs";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import { getPatientProfileStatus } from "@/lib/actions/profile";
import { PasswordInput } from "@/components/auth/PasswordInput";

export function LoginForm() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const locale = getLocaleFromPathname(pathname) || "en";
  const requestedRedirect = searchParams.get("redirect");
  const verified = searchParams.get("verified") === "true";
  const verificationRequired = searchParams.get("verification") === "required";
  const { login } = useAuth();
  const registerHref = localizedPath(
    locale,
    requestedRedirect
      ? `/register?redirect=${encodeURIComponent(safeAuthRedirect(requestedRedirect, localizedPath(locale, "/dashboard/patient")))}`
      : "/register",
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const result = await login(email, password, rememberMe);
    setIsLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    const dashboardPath = result.user ? getDashboardPath(result.user) : "/dashboard/patient";
    let destinationPath = dashboardPath;
    if (result.user?.role === "patient") {
      const profileStatus = await getPatientProfileStatus();
      if (!profileStatus.emailVerified || !profileStatus.profileComplete) {
        destinationPath = "/complete-profile";
      }
    }
    const fallback = localizedPath(locale, destinationPath);
    const destination = destinationPath === "/complete-profile"
      ? fallback
      : requestedRedirect
        ? localizedPath(locale, safeAuthRedirect(requestedRedirect, fallback))
        : fallback;
    router.push(destination);
  };

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      <div className="mb-6">
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Welcome back
        </h1>
        <p className="mt-1 text-sm leading-[22px] text-[var(--od-muted)]">
          Sign in to your OnlineDoc account
        </p>
      </div>

      {verified && (
        <p
          role="status"
          className="mb-5 rounded-[10px] border border-[var(--od-brand)]/40 bg-[var(--od-brand)]/10 px-3.5 py-3 text-sm leading-[22px] text-[var(--od-primary)]"
        >
          Email verified successfully.
        </p>
      )}

      {verificationRequired && (
        <p
          role="alert"
          className="mb-5 rounded-[10px] border border-[var(--od-error)]/30 bg-[#FEF2F2] px-3.5 py-3 text-sm leading-[22px] text-[var(--od-error-text)]"
        >
          Verify your email address before completing your profile.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Email address
          </label>
          <input
            id="email"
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
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
          >
            Password
          </label>
          <PasswordInput
            id="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label
            htmlFor="remember-me"
            className="inline-flex min-h-11 cursor-pointer items-center gap-2.5"
          >
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-[18px] w-[18px] rounded-[4px] border border-[var(--od-border)] accent-[var(--od-brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
            />
            <span className="text-sm leading-[22px] text-[var(--od-muted)]">Remember me</span>
          </label>
          <Link
            href={localizedPath(locale, "/forgot-password")}
            className="inline-flex min-h-11 items-center text-sm font-medium leading-[22px] text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
          >
            Forgot password?
          </Link>
        </div>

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
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <p className="mt-6 border-t border-[var(--od-border)] pt-5 text-center text-sm leading-[22px] text-[var(--od-muted)]">
        Don&apos;t have an account?{" "}
        <Link
          href={registerHref}
          className="font-medium text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
