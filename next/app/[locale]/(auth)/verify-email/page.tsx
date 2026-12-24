"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { getDashboardPath } from "@/lib/clinician-status";
import { safeAuthRedirect } from "@/lib/auth-redirect.mjs";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import { getPatientProfileStatus } from "@/lib/actions/profile";

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";
  const callbackURL = searchParams.get("callbackURL");
  const redirectTo = callbackURL && callbackURL !== "/"
    ? safeAuthRedirect(callbackURL, "")
    : "";
  const redirectQuery = redirectTo ? `&redirect=${encodeURIComponent(redirectTo)}` : "";
  const loginHref = `/login?verified=true${redirectQuery}`;
  const signInHref = redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : "/login";
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No verification token provided.");
      return;
    }

    async function verify() {
      try {
        const { authClient } = await import("@/lib/auth-client");
        const { error: err } = await authClient.verifyEmail({ query: { token } });
        if (err) {
          setStatus("error");
          setMessage(err.message || "Verification failed. The link may have expired.");
          return;
        }
        setStatus("success");
        setMessage("Email verified successfully!");
        const { data: session } = await authClient.getSession();
        let destination = loginHref;
        if (session?.user) {
          destination = redirectTo && redirectTo !== "/complete-profile"
            ? redirectTo
            : getDashboardPath(session.user as any);
          if ((session.user as any).role === "patient") {
            const profileStatus = await getPatientProfileStatus();
            if (!profileStatus.emailVerified || !profileStatus.profileComplete) {
              const locale = getLocaleFromPathname(window.location.pathname);
              destination = localizedPath(locale, "/complete-profile");
            }
          }
        }
        setTimeout(() => router.push(destination), 900);
      } catch {
        setStatus("error");
        setMessage("Something went wrong. Please try again.");
      }
    }

    verify();
  }, [token, router, redirectTo, loginHref]);

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 text-center shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      {status === "verifying" && (
        <>
          <div className="mx-auto mb-4 h-12 w-12 animate-pulse rounded-full bg-[var(--od-border)]" />
          <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
            Verifying your email
          </h1>
          <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
            Please wait...
          </p>
        </>
      )}

      {status === "success" && (
        <>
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
            Email verified
          </h1>
          <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
            {message}
          </p>
          <Link
            href={loginHref}
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-[10px] bg-[var(--od-primary)] px-6 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
          >
            Sign in
          </Link>
        </>
      )}

      {status === "error" && (
        <>
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--od-error)]/30 bg-[#FEF2F2]">
            <svg
              aria-hidden="true"
              className="h-6 w-6 text-[var(--od-error)]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
            Verification failed
          </h1>
          <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
            {message}
          </p>
          <Link
            href={signInHref}
            className="mt-5 inline-flex min-h-11 items-center text-sm font-medium leading-[22px] text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
          >
            Back to login
          </Link>
        </>
      )}
    </div>
  );
}
