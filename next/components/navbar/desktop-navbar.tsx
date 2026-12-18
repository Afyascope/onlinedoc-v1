"use client";
import { Logo } from "@/components/logo";
import { Button } from "@/components/elements/button";
import { NavbarItem } from "./navbar-item";
import { useMotionValueEvent, useScroll, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Link } from "next-view-transitions";
import { LocaleSwitcher } from "../locale-switcher";
import { healthLabel } from "@/lib/health/content";
import { localizedPath } from "@/lib/locale-path.mjs";

type NavItem = {
  URL: string;
  text: string;
  target?: string;
};

type Props = {
  leftNavbarItems: NavItem[];
  rightNavbarItems: NavItem[];
  logo: any;
  locale: string;
};

export const DesktopNavbar = ({ leftNavbarItems, rightNavbarItems, logo, locale }: Props) => {
  const { scrollY } = useScroll();
  const shouldReduceMotion = useReducedMotion();

  const [showBackground, setShowBackground] = useState(false);

  useMotionValueEvent(scrollY, "change", (value) => {
    setShowBackground(value > 100);
  });

  return (
    <motion.div
      className="relative mx-auto flex w-full items-center justify-between rounded-full border border-black/5 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-xl"
      animate={shouldReduceMotion ? undefined : { boxShadow: showBackground ? "0px 10px 30px rgba(15,42,67,0.11)" : "0px 1px 3px rgba(15,42,67,0.05)" }}
      transition={shouldReduceMotion ? undefined : { duration: 0.3 }}
    >
      <div className="flex min-w-0 flex-row items-center gap-2">
        <Logo locale={locale} image={logo?.image} />
        <div className="flex items-center gap-1">
          <NavbarItem href={localizedPath(locale, "/health")}>{healthLabel(locale, "library")}</NavbarItem>
          {leftNavbarItems.map((item) => (
            <NavbarItem
              href={item.URL.startsWith("http") ? item.URL : localizedPath(locale, item.URL)}
              key={`${item.text}-${item.URL}`}
              target={item.target}
            >
              {item.text}
            </NavbarItem>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <LocaleSwitcher currentLocale={locale} />

        {rightNavbarItems.map((item, index) => (
          <Button
            key={`${item.text}-${item.URL}`}
            variant={index === rightNavbarItems.length - 1 ? "primary" : "simple"}
            as={Link}
            href={item.URL.startsWith("http") ? item.URL : localizedPath(locale, item.URL)}
            target={item.target}
            rel={item.target === "_blank" ? "noopener noreferrer" : undefined}
          >
            {item.text}
          </Button>
        ))}
      </div>
    </motion.div>
  );
};
