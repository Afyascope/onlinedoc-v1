"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { getDashboardPath } from "@/lib/clinician-status";
import { localizedPath } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

export function useNavbarAuth(locale: string, onSignedOut: () => void = () => {}) {
  const router = useRouter();
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const signingOutRef = useRef(false);
  const copy = getPublicUiCopy(locale).common;

  const signOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setIsSigningOut(true);
    setSignOutError("");

    try {
      await logout();
    } catch {
      setSignOutError(copy.signOutError);
      signingOutRef.current = false;
      setIsSigningOut(false);
      return;
    }

    onSignedOut();
    router.replace(localizedPath(locale, "/"));
    router.refresh();
    signingOutRef.current = false;
    setIsSigningOut(false);
  }, [copy.signOutError, locale, logout, onSignedOut, router]);

  return {
    user,
    isLoading,
    isAuthenticated,
    dashboardHref: user ? localizedPath(locale, getDashboardPath(user)) : null,
    isSigningOut,
    signOutError,
    signOut,
  };
}
