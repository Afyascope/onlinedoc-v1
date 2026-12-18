"use client";

import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";
import { getLocaleFromPathname } from "@/lib/locale-path.mjs";
import { ReactNode } from "react";

type Props = {
  href: string; // FIXED: Changed from 'never' to 'string'
  children: ReactNode;
  active?: boolean;
  className?: string;
  target?: string;
};

export function NavbarItem({
  children,
  href,
  active,
  target,
  className,
}: Props) {
  const pathname = usePathname();
  const currentPath = (pathname || "/").replace(/\/+$/, "") || "/";
  const hrefPath = (href.split(/[?#]/, 1)[0] || "/").replace(/\/+$/, "") || "/";
  const locale = getLocaleFromPathname(currentPath);
  const isHome = hrefPath === "/" || (locale !== null && hrefPath === `/${locale}`);
  const isActive = Boolean(active) || (isHome
    ? currentPath === hrefPath
    : currentPath === hrefPath || currentPath.startsWith(`${hrefPath}/`));

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      target={target}
      rel={target === "_blank" ? "noopener noreferrer" : undefined}
      className={cn(
        "flex min-h-11 items-center justify-center rounded-full px-3 py-2 text-sm font-medium leading-[110%] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
        "text-neutral-600 hover:bg-primary/5 hover:text-primary",
        isActive && "bg-primary/10 text-primary shadow-[0px_1px_0px_0px_rgba(15,42,67,0.1)_inset]",
        className
      )}
    >
      {children}
    </Link>
  );
}
