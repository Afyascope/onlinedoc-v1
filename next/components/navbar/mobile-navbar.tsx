"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";
import { IoIosMenu, IoIosClose } from "react-icons/io";
import { Button } from "@/components/elements/button";
import { Logo } from "@/components/logo";
import { LocaleSwitcher } from "../locale-switcher";
import { healthLabel } from "@/lib/health/content";
import { localizedPath } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { authActionForUrl } from "@/lib/navbar-auth.mjs";
import { useNavbarAuth } from "./use-navbar-auth";

type NavItem = {
  URL: string;
  text: string;
  target?: string;
  children?: NavItem[];
};

type Props = {
  leftNavbarItems: NavItem[];
  rightNavbarItems: NavItem[];
  logo: any;
  locale: string;
};

export const MobileNavbar = ({ leftNavbarItems, rightNavbarItems, logo, locale }: Props) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const copy = getPublicUiCopy(locale).common;
  const closeMenu = useCallback(() => setOpen(false), []);
  const {
    user,
    isLoading,
    isAuthenticated,
    dashboardHref,
    isSigningOut,
    signOutError,
    signOut,
  } = useNavbarAuth(locale, closeMenu);
  const visibleRightNavbarItems = isAuthenticated || isLoading
    ? rightNavbarItems.filter((item) => !authActionForUrl(item.URL))
    : rightNavbarItems;

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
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
      trigger?.focus();
    };
  }, [open, closeMenu]);

  const hrefFor = (url: string) => url.startsWith("http") ? url : localizedPath(locale, url);

  return (
    <div className="flex w-full items-center justify-between rounded-full border border-border bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-xl">
      <Logo image={logo?.image} locale={locale} />

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? copy.closeMenu : copy.openMenu}
        aria-expanded={open}
        aria-controls="mobile-navigation-menu"
        aria-haspopup="dialog"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        <IoIosMenu aria-hidden="true" className="h-6 w-6" />
      </button>

      {open && typeof document !== "undefined" ? createPortal(
        <div
          id="mobile-navigation-menu"
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={copy.mobileNavigationLabel}
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto overscroll-contain bg-surface px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]"
        >
          <div className="flex items-center justify-between gap-3">
            <Logo locale={locale} image={logo?.image} />
            <div className="flex items-center gap-2">
              <LocaleSwitcher currentLocale={locale} />
              <button
                ref={closeRef}
                type="button"
                onClick={closeMenu}
                aria-label={copy.closeMenu}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                <IoIosClose aria-hidden="true" className="h-7 w-7" />
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start gap-1">
            <Link
              href={localizedPath(locale, "/health")}
              onClick={closeMenu}
              className="flex min-h-11 w-full items-center rounded-xl px-2 text-lg font-bold text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {healthLabel(locale, "library")}
            </Link>
            {leftNavbarItems.map((navItem, idx) => (
              <div key={`mobile-nav-${idx}-${navItem.text}`} className="w-full">
                {navItem.children && navItem.children.length > 0 ? (
                  <>
                    {navItem.children.map((childNavItem, cIdx) => (
                      <Link
                        key={`mobile-child-${cIdx}-${childNavItem.text}`}
                        href={hrefFor(childNavItem.URL)}
                        target={childNavItem.target}
                        rel={childNavItem.target === "_blank" ? "noopener noreferrer" : undefined}
                        onClick={closeMenu}
                        className="flex min-h-11 w-full items-center rounded-xl px-2 text-base font-medium text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        {childNavItem.text}
                      </Link>
                    ))}
                  </>
                ) : (
                  <Link
                    href={hrefFor(navItem.URL)}
                    target={navItem.target}
                    rel={navItem.target === "_blank" ? "noopener noreferrer" : undefined}
                    onClick={closeMenu}
                    className="flex min-h-11 w-full items-center rounded-xl px-2 text-lg font-bold text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {navItem.text}
                  </Link>
                )}
              </div>
            ))}
          </div>

          <div className="mt-auto flex w-full flex-col gap-2 pt-8">
            {visibleRightNavbarItems.map((item, index) => (
              <Button
                key={`mobile-action-${index}-${item.text}`}
                variant={index === visibleRightNavbarItems.length - 1 ? "primary" : "outline"}
                as={Link}
                href={hrefFor(item.URL)}
                target={item.target}
                rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
                onClick={closeMenu}
                className="w-full"
              >
                {item.text}
              </Button>
            ))}
            {isLoading ? (
              <span
                role="status"
                aria-label={copy.accountLoading}
                className="h-12 w-full rounded-xl bg-neutral-100"
              />
            ) : isAuthenticated && user && dashboardHref ? (
              <div className="w-full rounded-2xl border border-border bg-white p-4">
                <p className="truncate text-sm font-semibold text-primary">{user.name}</p>
                <p className="truncate text-xs text-neutral-600">{user.email}</p>
                <Link
                  href={dashboardHref}
                  onClick={closeMenu}
                  className="mt-3 flex min-h-11 w-full items-center rounded-xl px-2 text-sm font-semibold text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {copy.dashboard}
                </Link>
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => void signOut()}
                  className="mt-1 flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm font-semibold text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-wait disabled:opacity-60"
                >
                  {isSigningOut ? copy.signingOut : copy.signOut}
                </button>
                {signOutError ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-error">
                    {signOutError}
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                {!rightNavbarItems.some((item) => authActionForUrl(item.URL) === "login") ? (
                  <Button
                    variant="outline"
                    as={Link}
                    href={localizedPath(locale, "/login")}
                    onClick={closeMenu}
                    className="w-full"
                  >
                    {copy.login}
                  </Button>
                ) : null}
                {!rightNavbarItems.some((item) => authActionForUrl(item.URL) === "register") ? (
                  <Button
                    variant="primary"
                    as={Link}
                    href={localizedPath(locale, "/register")}
                    onClick={closeMenu}
                    className="w-full"
                  >
                    {copy.register}
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
};
