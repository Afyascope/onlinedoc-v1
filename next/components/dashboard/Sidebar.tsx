"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { usePathname } from "next/navigation";
import { Link } from "next-view-transitions";
import { cn } from "@/lib/utils";
import { stripLocalePrefix } from "@/lib/admin-route-path.mjs";
import type { UserRole } from "@/types/auth";
import {
  IconDashboard,
  IconCalendarDue,
  IconFiles,
  IconPill,
  IconCreditCard,
  IconUser,
  IconUsers,
  IconStethoscope,
  IconClipboardList,
  IconSettings,
  IconPencil,
  IconArrowLeft,
  IconMenu2,
  IconX,
  IconBell,
  IconMessageChatbot,
  IconShoppingCart,
  IconBooks,
  IconPackage,
  IconCategory,
  IconReport,
  IconChartBar,
  IconHistory,
  IconDatabase,
  IconFileCheck,
} from "@tabler/icons-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const navConfig: Record<UserRole, NavItem[]> = {
  patient: [
    { label: "Overview", href: "/dashboard/patient", icon: <IconDashboard size={20} /> },
    { label: "Consultations", href: "/dashboard/patient/consultations", icon: <IconMessageChatbot size={20} /> },
    { label: "Appointments", href: "/dashboard/patient/appointments", icon: <IconCalendarDue size={20} /> },
    { label: "Medical History", href: "/dashboard/patient/medical-history", icon: <IconClipboardList size={20} /> },
    { label: "Medical Records", href: "/dashboard/patient/records", icon: <IconFiles size={20} /> },
    { label: "Prescriptions", href: "/dashboard/patient/prescriptions", icon: <IconPill size={20} /> },
    { label: "Payments", href: "/dashboard/patient/payments", icon: <IconCreditCard size={20} /> },
    { label: "Library", href: "/dashboard/patient/library", icon: <IconBooks size={20} /> },
    { label: "Orders", href: "/dashboard/patient/orders", icon: <IconShoppingCart size={20} /> },
    { label: "Notifications", href: "/dashboard/notifications", icon: <IconBell size={20} /> },
    { label: "Consent", href: "/dashboard/patient/consent", icon: <IconFileCheck size={20} /> },
    { label: "Profile", href: "/dashboard/patient/profile", icon: <IconUser size={20} /> },
  ],
  clinician: [
    { label: "Overview", href: "/dashboard/clinician", icon: <IconDashboard size={20} /> },
    { label: "Patients", href: "/dashboard/clinician/patients", icon: <IconUsers size={20} /> },
    { label: "Schedule", href: "/dashboard/clinician/schedule", icon: <IconCalendarDue size={20} /> },
    { label: "Consultations", href: "/dashboard/clinician/consultations", icon: <IconStethoscope size={20} /> },
    { label: "My Products", href: "/dashboard/clinician/products", icon: <IconPackage size={20} /> },
    { label: "Notifications", href: "/dashboard/notifications", icon: <IconBell size={20} /> },
    { label: "Profile", href: "/dashboard/clinician/profile", icon: <IconUser size={20} /> },
  ],
  admin: [
    { label: "Overview", href: "/dashboard/admin", icon: <IconDashboard size={20} /> },
    { label: "Users", href: "/dashboard/admin/users", icon: <IconUsers size={20} /> },
    { label: "Clinicians", href: "/dashboard/admin/clinicians", icon: <IconStethoscope size={20} /> },
    { label: "Consultations", href: "/dashboard/admin/consultations", icon: <IconMessageChatbot size={20} /> },
    { label: "Catalogue", href: "/dashboard/admin/catalogue", icon: <IconDatabase size={20} /> },
    { label: "Marketplace", href: "/dashboard/admin/products", icon: <IconPackage size={20} /> },
    { label: "Orders", href: "/dashboard/admin/orders", icon: <IconShoppingCart size={20} /> },
    { label: "Payments", href: "/dashboard/admin/payments", icon: <IconCreditCard size={20} /> },
    { label: "Content", href: "/dashboard/admin/content", icon: <IconPencil size={20} /> },
    { label: "Notifications", href: "/dashboard/admin/notifications", icon: <IconBell size={20} /> },
    { label: "Reports", href: "/dashboard/admin/reports", icon: <IconReport size={20} /> },
    { label: "Analytics", href: "/dashboard/admin/analytics", icon: <IconChartBar size={20} /> },
    { label: "Audit Logs", href: "/dashboard/admin/audit-logs", icon: <IconHistory size={20} /> },
    { label: "Settings", href: "/dashboard/admin/settings", icon: <IconSettings size={20} /> },
  ],
};

export function DashboardSidebar() {
  const pathname = usePathname();
  const locale = pathname.split('/')[1] || 'en';
  const routePathname = stripLocalePrefix(pathname);
  const { role } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(true);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const items = role ? navConfig[role] : [];
  const isHidden = isMobile && !isOpen;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobile(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isMobile) setIsOpen(false);
  }, [isMobile]);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (sidebarRef.current) sidebarRef.current.inert = isHidden;
  }, [isHidden]);

  const closeMenu = useCallback((restoreFocus = false) => {
    if (restoreFocus) triggerRef.current?.focus();
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen || !isMobile) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== "Tab") return;

      const panel = sidebarRef.current;
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute("hidden"));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isMobile, closeMenu]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((value) => !value)}
        className="lg:hidden fixed top-[max(1rem,env(safe-area-inset-top))] left-[max(1rem,env(safe-area-inset-left))] z-50 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-white border border-border shadow-sm hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={isOpen}
        aria-controls="dashboard-sidebar"
        aria-haspopup="dialog"
      >
        {isOpen ? <IconX size={20} className="text-primary" aria-hidden="true" /> : <IconMenu2 size={20} className="text-primary" aria-hidden="true" />}
      </button>

      <aside
        id="dashboard-sidebar"
        ref={sidebarRef}
        role={isOpen && isMobile ? "dialog" : undefined}
        aria-modal={isOpen && isMobile ? true : undefined}
        aria-label="Dashboard navigation"
        aria-hidden={isHidden || undefined}
        className={cn(
          "fixed lg:sticky top-0 left-0 h-dvh lg:h-screen w-64 max-w-[85vw] bg-white border-r border-border flex flex-col transition-transform duration-200 z-40",
          "lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 border-b border-border">
          <Link href={`/${locale}`} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand flex items-center justify-center text-white font-bold text-sm font-primary">
              OD
            </div>
            <span className="text-lg font-bold text-primary font-primary tracking-tight">OnlineDoc</span>
          </Link>
          <button
            ref={closeRef}
            type="button"
            onClick={() => closeMenu(true)}
            className="lg:hidden inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-50 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            aria-label="Close navigation menu"
          >
            <IconX size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto no-scrollbar overscroll-contain" aria-label="Dashboard sections">
          {items.map((item) => {
            const isActive = routePathname === item.href || routePathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(event) => {
                  event.currentTarget.blur();
                  setIsOpen(false);
                }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  isActive
                    ? "bg-brand/10 text-brand"
                    : "text-neutral-600 hover:bg-neutral-50 hover:text-primary"
                )}
              >
                <span className={cn(
                  "shrink-0",
                  isActive ? "text-brand" : "text-neutral-400"
                )}>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-border">
          <Link
            href={`/${locale}`}
            onClick={(event) => {
              event.currentTarget.blur();
              setIsOpen(false);
            }}
            className="flex min-h-11 items-center gap-2 px-4 py-2.5 text-sm text-neutral-500 hover:text-primary rounded-xl hover:bg-neutral-50 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <IconArrowLeft size={18} />
            Back to site
          </Link>
        </div>
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-30 lg:hidden"
          onClick={() => closeMenu(true)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
