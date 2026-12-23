"use client";

import { useState } from "react";
import { Link } from "next-view-transitions";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, redirectTo: `${window.location.origin}/reset-password` }),
      });
      const body = await res.json();
      if (!res.ok || body.error) {
        setError(body.error?.message || body.statusText || "Something went wrong");
        return;
      }
      setSent(true);
    } catch {
      setError("Failed to send reset email. Please try again.");
    }
  };

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      <div className="mb-6">
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Forgot password
        </h1>
        <p className="mt-1 text-sm leading-[22px] text-[var(--od-muted)]">
          Enter your email and we&apos;ll send you a reset link.
        </p>
      </div>

      {sent ? (
        <div className="text-center">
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
          <p className="text-sm leading-[22px] text-[var(--od-muted)]">
            Check your email. We sent a reset link to{" "}
            <strong className="font-semibold text-[var(--od-primary)]">{email}</strong>.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex min-h-11 items-center text-sm font-medium leading-[22px] text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
          >
            Back to login
          </Link>
        </div>
      ) : (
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
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--od-primary)] px-5 text-sm font-semibold leading-[22px] text-white transition-colors hover:bg-[var(--od-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
          >
            Send reset link
          </button>

          <p className="border-t border-[var(--od-border)] pt-5 text-center text-sm leading-[22px] text-[var(--od-muted)]">
            Remember your password?{" "}
            <Link
              href="/login"
              className="font-medium text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
