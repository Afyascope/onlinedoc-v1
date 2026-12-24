"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { PasswordInput } from "@/components/auth/PasswordInput";

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    try {
      const { authClient } = await import("@/lib/auth-client");
      const { error: err } = await authClient.resetPassword({
        token,
        newPassword: password,
      });
      if (err) {
        setError(err.message || "Invalid or expired reset link");
        return;
      }
      setSuccess(true);
      setTimeout(() => router.push("/login"), 3000);
    } catch {
      setError("Failed to reset password. Please try again.");
    }
  };

  if (!token) {
    return (
      <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 text-center shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Invalid link
        </h1>
        <p className="mt-2 text-sm leading-[22px] text-[var(--od-muted)]">
          This password reset link is missing or invalid.
        </p>
        <Link
          href="/forgot-password"
          className="mt-5 inline-flex min-h-11 items-center text-sm font-medium leading-[22px] text-[var(--od-primary)] underline decoration-[var(--od-brand)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--od-primary-hover)] hover:decoration-[var(--od-brand-hover)]"
        >
          Request a new reset link
        </Link>
      </div>
    );
  }

  return (
    <div className="od-auth-card relative overflow-hidden rounded-2xl border border-[var(--od-border)] bg-[var(--od-surface)] p-6 shadow-[0_1px_2px_rgba(15,42,67,0.04),0_16px_40px_-24px_rgba(15,42,67,0.22)] sm:p-8">
      <div className="mb-6">
        <h1 className="text-[32px] font-semibold leading-[44px] tracking-[-0.03em] text-[var(--od-primary)]">
          Reset your password
        </h1>
        <p className="mt-1 text-sm leading-[22px] text-[var(--od-muted)]">
          Enter your new password below.
        </p>
      </div>

      {success ? (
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
            Password reset successful! Redirecting to login...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
            >
              New password
            </label>
            <PasswordInput
              id="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 characters"
              autoComplete="new-password"
            />
          </div>

          <div>
            <label
              htmlFor="confirm"
              className="mb-1.5 block text-sm font-medium leading-[22px] text-[var(--od-text)]"
            >
              Confirm new password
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
            Reset password
          </button>
        </form>
      )}
    </div>
  );
}
