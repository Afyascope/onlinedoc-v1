"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import type { UserRole } from "@/types/auth";
import { getClinicianStatus } from "@/lib/clinician-status";
import { isAdminPath, stripLocalePrefix } from "@/lib/admin-route-path.mjs";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  requiredClinicianStatus?: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  fallback?: React.ReactNode;
}

export function AuthGuard({ children, allowedRoles, requiredClinicianStatus, fallback }: AuthGuardProps) {
  const router = useRouter();
  const { isAuthenticated, isLoading, role, user } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const currentPath = window.location.pathname;
      const locale = getLocaleFromPathname(currentPath);
      router.push(`${localizedPath(locale, "/login")}?redirect=${encodeURIComponent(currentPath)}`);
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return;
    const path = window.location.pathname;
    const locale = getLocaleFromPathname(path);
    const pathWithoutLocale = stripLocalePrefix(path);
    const status = user.role === "clinician" ? getClinicianStatus(user) : null;
    if (user.role === "clinician" && status !== "APPROVED") {
      const target = status === "REJECTED" ? "/dashboard/clinician/rejected" : "/dashboard/clinician/pending";
      if (!path.endsWith(target)) router.replace(localizedPath(locale, target));
      return;
    }
    if (role === "clinician" && pathWithoutLocale.startsWith("/dashboard/patient")) router.replace(localizedPath(locale, "/dashboard/clinician"));
    if (requiredClinicianStatus && status !== requiredClinicianStatus) {
      router.replace(localizedPath(locale, status === "APPROVED" ? "/dashboard/clinician" : `/dashboard/clinician/${status?.toLowerCase() || "pending"}`));
      return;
    }
    if (role === "patient" && pathWithoutLocale.startsWith("/dashboard/clinician")) router.replace(localizedPath(locale, "/dashboard/patient"));
    if (role === "admin" && !isAdminPath(path)) {
      router.replace(localizedPath(locale, "/dashboard/admin"));
    }
  }, [isLoading, isAuthenticated, user, role, requiredClinicianStatus, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="h-8 w-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-primary font-primary mb-2">Access denied</h1>
          <p className="text-neutral-600 font-secondary text-sm">
            You do not have permission to access this page.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
