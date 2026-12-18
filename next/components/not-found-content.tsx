"use client";

import { Container } from "@/components/container";
import { Heading } from "@/components/elements/heading";
import { Subheading } from "@/components/elements/subheading";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";

export function NotFoundContent() {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname) ?? "en";
  const copy = getPublicUiCopy(locale).common;

  return (
    <div className="relative overflow-hidden py-40">
      <Container className="flex flex-col items-center text-center">
        <p aria-hidden="true" className="font-primary text-6xl font-bold text-brand md:text-8xl">
          404
        </p>
        <Heading as="h1" className="mt-4 text-3xl text-primary md:text-4xl">
          {copy.notFoundTitle}
        </Heading>
        <Subheading className="mx-auto mt-4 max-w-md">{copy.notFoundBody}</Subheading>
        <Link
          href={localizedPath(locale, "/")}
          className="mt-8 inline-flex items-center gap-2 font-medium text-brand transition-colors hover:text-brand-hover"
        >
          {copy.backToHome}
        </Link>
      </Container>
    </div>
  );
}
