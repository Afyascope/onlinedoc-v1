"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "next-view-transitions";
import { Button } from "@/components/elements/button";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { localizedPath } from "@/lib/locale-path.mjs";
import { authActionForUrl } from "@/lib/navbar-auth.mjs";
import { useNavbarAuth } from "./use-navbar-auth";

type NavItem = {
  URL: string;
  text: string;
  target?: string;
};

type Props = {
  locale: string;
  rightNavbarItems: NavItem[];
};

export function DesktopAuthNavigation({ locale, rightNavbarItems }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const copy = getPublicUiCopy(locale).common;
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const {
    user,
    isLoading,
    isAuthenticated,
    dashboardHref,
    isSigningOut,
    signOutError,
    signOut,
  } = useNavbarAuth(locale, closeMenu);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRootRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
      const items = Array.from(menuRootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
      if (items.length === 0) return;

      event.preventDefault();
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      const nextIndex = event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : event.key === "ArrowDown"
            ? (currentIndex + 1) % items.length
            : (currentIndex <= 0 ? items.length : currentIndex) - 1;
      items[nextIndex]?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    menuRootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const visibleItems = isAuthenticated
    ? rightNavbarItems.filter((item) => !authActionForUrl(item.URL))
    : isLoading
      ? rightNavbarItems.filter((item) => !authActionForUrl(item.URL))
      : rightNavbarItems;
  const hasLogin = rightNavbarItems.some((item) => authActionForUrl(item.URL) === "login");
  const hasRegister = rightNavbarItems.some((item) => authActionForUrl(item.URL) === "register");

  return (
    <div className="flex items-center gap-2">
      {visibleItems.map((item, index) => (
        <Button
          key={`${item.text}-${item.URL}`}
          variant={index === visibleItems.length - 1 ? "primary" : "simple"}
          as={Link}
          href={item.URL.startsWith("http") ? item.URL : localizedPath(locale, item.URL)}
          target={item.target}
          rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
        >
          {item.text}
        </Button>
      ))}

      {isLoading ? (
        <span
          role="status"
          aria-label={copy.accountLoading}
          className="h-10 w-28 rounded-full bg-neutral-100"
        />
      ) : isAuthenticated && user && dashboardHref ? (
        <div ref={menuRootRef} className="relative">
          <button
            ref={triggerRef}
            type="button"
            aria-label={`${copy.accountMenu}: ${user.name}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls="desktop-account-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex min-h-10 max-w-48 items-center gap-2 rounded-full border border-border bg-white px-4 text-sm font-semibold text-primary transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <span className="truncate">{user.name}</span>
            <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 fill-none stroke-current">
              <path d="m2.5 4.5 3.5 3 3.5-3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {menuOpen ? (
            <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border bg-white p-2 shadow-lg">
              <div className="border-b border-border px-3 py-2">
                <p className="truncate text-sm font-semibold text-primary">{user.name}</p>
                <p className="truncate text-xs text-neutral-600">{user.email}</p>
              </div>
              <div
                id="desktop-account-menu"
                role="menu"
                aria-label={copy.accountMenu}
              >
                <Link
                  role="menuitem"
                  tabIndex={-1}
                  href={dashboardHref}
                  onClick={closeMenu}
                  className="mt-1 flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {copy.dashboard}
                </Link>
                <button
                  role="menuitem"
                  tabIndex={-1}
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => void signOut()}
                  className="flex min-h-10 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-wait disabled:opacity-60"
                >
                  {isSigningOut ? copy.signingOut : copy.signOut}
                </button>
              </div>
              {signOutError ? (
                <p role="alert" className="px-3 py-2 text-xs font-medium text-error">
                  {signOutError}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {!hasLogin ? (
            <Button variant="simple" as={Link} href={localizedPath(locale, "/login")}>
              {copy.login}
            </Button>
          ) : null}
          {!hasRegister ? (
            <Button variant="primary" as={Link} href={localizedPath(locale, "/register")}>
              {copy.register}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
