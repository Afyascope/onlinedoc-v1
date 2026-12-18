"use client";
import { DesktopNavbar } from "./desktop-navbar";
import { MobileNavbar } from "./mobile-navbar";
import { motion } from "framer-motion";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

type NavItem = {
  URL: string;
  text: string;
  target?: string;
  children?: NavItem[];
};

export function Navbar({ data, locale }: { data: any; locale: string }) {
  const copy = getPublicUiCopy(locale).common;
  const leftNavbarItems: NavItem[] = Array.isArray(data?.left_navbar_items) ? data.left_navbar_items : [];
  const rightNavbarItems: NavItem[] = Array.isArray(data?.right_navbar_items) ? data.right_navbar_items : [];

  return (
    <motion.nav
      aria-label={copy.mainNavigationLabel}
      className="fixed inset-x-0 top-3 z-50 mx-auto w-[95%] max-w-7xl lg:top-4"
    >
      <div className="hidden w-full lg:block">
        <DesktopNavbar
          locale={locale}
          leftNavbarItems={leftNavbarItems}
          rightNavbarItems={rightNavbarItems}
          logo={data?.logo}
        />
      </div>
      <div className="flex h-full w-full items-center lg:hidden">
        <MobileNavbar
          locale={locale}
          leftNavbarItems={leftNavbarItems}
          rightNavbarItems={rightNavbarItems}
          logo={data?.logo}
        />
      </div>
    </motion.nav>
  );
}
